import {
  handleSendSms,
  hashPhone,
  isAllowedCountry,
  limitFrom,
  maskPhone,
  secretsFrom,
  targetNumber,
  verifyWebhook,
  type SendSmsDeps,
} from '../../../supabase/functions/send-sms/core';
import { msg91Body, msg91ConfigFrom, sendViaMsg91 } from '../../../supabase/functions/send-sms/msg91';

const UID = '3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b';
const PHONE = '919876543210';
const OTP = '482913';
const b64 = (text: string) => btoa(text);
const unb64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const SECRET_B64 = b64('0123456789abcdef0123456789abcdef');
const SECRET = `v1,whsec_${SECRET_B64}`;

const body = (user: object = { id: UID, phone: PHONE }, otp: unknown = OTP) => JSON.stringify({ user, sms: { otp } });

async function sign(raw: string, id = 'msg_1', timestamp = Math.floor(Date.now() / 1000), secret = SECRET_B64) {
  const key = await crypto.subtle.importKey('raw', unb64(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${raw}`)))));
  return { 'webhook-id': id, 'webhook-timestamp': String(timestamp), 'webhook-signature': `v1,${sig}` };
}

function fakes(overrides: Partial<SendSmsDeps> = {}) {
  const logs: { message: string; detail?: Record<string, unknown> }[] = [];
  const finished: unknown[] = [];
  const blocked: unknown[] = [];
  const deps: SendSmsDeps = {
    verifySignature: jest.fn(async () => true),
    hashPhone: jest.fn(async (e164: string) => `hash:${e164.length}`),
    limits: { perHour: 5, perDay: 10, globalDay: 100 },
    reserve: jest.fn(async () => ({ allowed: true, reason: null, id: 'row-1' })),
    logBlocked: jest.fn(async (input) => void blocked.push(input)),
    finish: jest.fn(async (id, outcome) => void finished.push({ id, ...outcome })),
    send: jest.fn(async () => ({ ok: true as const, messageId: 'm-1' })),
    log: (message, detail) => void logs.push({ message, detail }),
    ...overrides,
  };
  return { deps, logs, finished, blocked };
}

describe('send-sms hook', () => {
  it('sends the code to an Indian number and records it as sent', async () => {
    const { deps, finished } = fakes();
    const result = await handleSendSms(deps, body(), {});
    expect(result).toEqual({ status: 200, body: {} });
    expect(deps.send).toHaveBeenCalledWith('+919876543210', OTP);
    expect(finished).toEqual([{ id: 'row-1', status: 'sent', messageId: 'm-1', error: null }]);
  });

  it('prefers the number Supabase names in sms.phone', async () => {
    const { deps } = fakes();
    const raw = JSON.stringify({ user: { id: UID, phone: PHONE }, sms: { otp: OTP, phone: '+919123456789' } });
    await handleSendSms(deps, raw, {});
    expect(deps.send).toHaveBeenCalledWith('+919123456789', OTP);
  });

  it('refuses a bad signature before reading the body', async () => {
    const { deps } = fakes({ verifySignature: jest.fn(async () => false) });
    expect(await handleSendSms(deps, body(), {})).toMatchObject({ status: 401, body: { error: { message: 'bad_signature' } } });
    expect(deps.reserve).not.toHaveBeenCalled();
    expect(deps.send).not.toHaveBeenCalled();
  });

  it('treats a throwing signature check as a refusal', async () => {
    const { deps } = fakes({ verifySignature: jest.fn(async () => Promise.reject(new Error('boom'))) });
    expect((await handleSendSms(deps, body(), {})).status).toBe(401);
  });

  it.each([
    ['not json', '{nope'],
    ['no user', JSON.stringify({ sms: { otp: OTP } })],
    ['short code', body({ id: UID, phone: PHONE }, '1234')],
    ['non-digit code', body({ id: UID, phone: PHONE }, 'abcdef')],
    ['no number', body({ id: UID })],
  ])('rejects a malformed request: %s', async (_name, raw) => {
    const { deps } = fakes();
    expect((await handleSendSms(deps, raw, {})).status).toBe(400);
    expect(deps.send).not.toHaveBeenCalled();
  });

  it.each([['14155552671'], ['447911123456'], ['911234567890'], ['9198765432']])('rejects %s outside India (or not a mobile)', async (phone) => {
    const { deps, blocked } = fakes();
    const result = await handleSendSms(deps, body({ id: UID, phone }), {});
    expect(result).toMatchObject({ status: 403, body: { error: { message: 'country_not_allowed' } } });
    expect(deps.reserve).not.toHaveBeenCalled();
    expect(deps.send).not.toHaveBeenCalled();
    expect(blocked).toHaveLength(1);
  });

  it.each(['number_hour', 'number_day', 'global_day'] as const)('answers 429 and sends nothing when the %s limit is hit', async (reason) => {
    const { deps } = fakes({ reserve: jest.fn(async () => ({ allowed: false, reason, id: 'row-2' })) });
    expect(await handleSendSms(deps, body(), {})).toMatchObject({ status: 429, body: { error: { message: 'rate_limited' } } });
    expect(deps.send).not.toHaveBeenCalled();
  });

  it('passes the configured limits to the reservation', async () => {
    const { deps } = fakes();
    await handleSendSms(deps, body(), {});
    expect(deps.reserve).toHaveBeenCalledWith(expect.objectContaining({ limits: { perHour: 5, perDay: 10, globalDay: 100 }, userId: UID, phoneMasked: '+91 •••••••210' }));
  });

  it('returns an error and records the failure when the provider refuses', async () => {
    const { deps, finished } = fakes({ send: jest.fn(async () => ({ ok: false as const, error: 'msg91:no balance' })) });
    expect(await handleSendSms(deps, body(), {})).toMatchObject({ status: 502, body: { error: { message: 'provider_failed' } } });
    expect(finished).toEqual([{ id: 'row-1', status: 'failed', messageId: null, error: 'msg91:no balance' }]);
  });

  it('turns a provider that throws into a recorded failure', async () => {
    const { deps, finished } = fakes({ send: jest.fn(async () => Promise.reject(new Error('socket'))) });
    expect((await handleSendSms(deps, body(), {})).status).toBe(502);
    expect(finished[0]).toMatchObject({ status: 'failed', error: 'threw:Error' });
  });

  it('answers 500 when the database is unreachable', async () => {
    const { deps } = fakes({ reserve: jest.fn(async () => Promise.reject(new Error('db'))) });
    expect((await handleSendSms(deps, body(), {})).status).toBe(500);
    expect(deps.send).not.toHaveBeenCalled();
  });

  it('never puts the code or the number in a log line or the response', async () => {
    const failing = fakes({ send: jest.fn(async () => ({ ok: false as const, error: 'msg91:refused' })) });
    const result = await handleSendSms(failing.deps, body(), {});
    const blockedRun = fakes({ reserve: jest.fn(async () => ({ allowed: false, reason: 'number_hour' as const, id: 'x' })) });
    await handleSendSms(blockedRun.deps, body(), {});
    const everything = JSON.stringify([result, failing.logs, blockedRun.logs]);
    expect(everything).not.toContain(OTP);
    expect(everything).not.toContain(PHONE);
  });
});

describe('target number', () => {
  it('uses the new number for a number change', () => {
    const user = { phone: PHONE, new_phone: '919123456789', phone_change_sent_at: '2026-12-08T10:00:00Z', confirmation_sent_at: '2026-12-01T10:00:00Z' };
    expect(targetNumber(user)).toBe('+919123456789');
  });
  it('ignores a stale new number when sign-in was requested later', () => {
    const user = { phone: PHONE, new_phone: '919123456789', phone_change_sent_at: '2026-12-01T10:00:00Z', confirmation_sent_at: '2026-12-08T10:00:00Z' };
    expect(targetNumber(user)).toBe('+919876543210');
  });
  it('accepts a leading plus and rejects junk', () => {
    expect(targetNumber({ phone: '+919876543210' })).toBe('+919876543210');
    expect(targetNumber({ phone: 'abc' })).toBeNull();
  });
});

describe('country, mask, limits helpers', () => {
  it('allows only Indian mobiles', () => {
    expect(isAllowedCountry('+919876543210')).toBe(true);
    expect(isAllowedCountry('+915876543210')).toBe(false);
    expect(isAllowedCountry('+14155552671')).toBe(false);
  });
  it('masks all but the last three digits', () => {
    expect(maskPhone('+919876543210')).toBe('+91 •••••••210');
  });
  it('reads limits as positive whole numbers', () => {
    expect(limitFrom('7', 5)).toBe(7);
    expect(limitFrom('0', 5)).toBe(5);
    expect(limitFrom('x', 5)).toBe(5);
    expect(limitFrom(undefined, 5)).toBe(5);
  });
  it('hashes a number to a stable value that depends on the key', async () => {
    const a = await hashPhone('k1', '+919876543210');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashPhone('k1', '+919876543210')).toBe(a);
    expect(await hashPhone('k2', '+919876543210')).not.toBe(a);
    expect(a).not.toContain('9876543210');
  });
});

describe('Standard Webhooks signature', () => {
  const secrets = secretsFrom(SECRET);
  it('accepts a correctly signed body', async () => {
    const raw = body();
    expect(await verifyWebhook(secrets, raw, await sign(raw), Math.floor(Date.now() / 1000))).toBe(true);
  });
  it('rejects a changed body, a wrong key, a missing header and an old timestamp', async () => {
    const raw = body();
    const now = Math.floor(Date.now() / 1000);
    expect(await verifyWebhook(secrets, raw + ' ', await sign(raw), now)).toBe(false);
    expect(await verifyWebhook(secrets, raw, await sign(raw, 'm', now, b64('another-secret-another-secret-12')), now)).toBe(false);
    expect(await verifyWebhook(secrets, raw, {}, now)).toBe(false);
    expect(await verifyWebhook(secrets, raw, await sign(raw, 'm', now - 3600), now)).toBe(false);
    expect(await verifyWebhook([], raw, await sign(raw), now)).toBe(false);
  });
  it('accepts either key while a secret is being rotated', async () => {
    const raw = body();
    const old = b64('old-old-old-old-old-old-old-old-');
    const both = secretsFrom(`v1,whsec_${old}|${SECRET}`);
    expect(await verifyWebhook(both, raw, await sign(raw), Math.floor(Date.now() / 1000))).toBe(true);
  });
});

describe('MSG91', () => {
  const config = msg91ConfigFrom({ authKey: 'AK', templateId: 'TPL', senderId: 'ONSTAR' })!;
  const reply = (data: unknown, status = 200) => jest.fn(async () => new Response(JSON.stringify(data), { status }));

  it('needs an auth key and a template id', () => {
    expect(msg91ConfigFrom({ authKey: 'AK' })).toBeNull();
    expect(msg91ConfigFrom({ templateId: 'T' })).toBeNull();
  });
  it('can use flow_id instead of template_id', () => {
    const flow = msg91ConfigFrom({ authKey: 'AK', templateId: 'F1', idField: 'flow_id' })!;
    expect(msg91Body(flow, '+919876543210', OTP)).toMatchObject({ flow_id: 'F1' });
    expect(msg91Body(flow, '+919876543210', OTP)).not.toHaveProperty('template_id');
  });
  it('builds the body with digits-only mobile and the OTP variable', () => {
    expect(msg91Body(config, '+919876543210', OTP)).toEqual({
      template_id: 'TPL',
      sender: 'ONSTAR',
      short_url: '0',
      recipients: [{ mobiles: '919876543210', VAR1: OTP }],
    });
  });
  it('reports success with the message id', async () => {
    const fetchImpl = reply({ type: 'success', message: 'req-123' });
    expect(await sendViaMsg91(config, '+919876543210', OTP, fetchImpl as unknown as typeof fetch)).toEqual({ ok: true, messageId: 'req-123' });
    expect((fetchImpl.mock.calls[0] as unknown[])[1]).toMatchObject({ headers: expect.objectContaining({ authkey: 'AK' }) });
  });
  it('reports a refusal that arrives as HTTP 200 with type error', async () => {
    const result = await sendViaMsg91(config, '+919876543210', OTP, reply({ type: 'error', message: 'Template mismatch' }) as unknown as typeof fetch);
    expect(result).toEqual({ ok: false, error: 'msg91:Template mismatch' });
  });
  it('reports an HTTP error without a body', async () => {
    const fetchImpl = jest.fn(async () => new Response('bad gateway', { status: 502 }));
    expect(await sendViaMsg91(config, '+919876543210', OTP, fetchImpl as unknown as typeof fetch)).toEqual({ ok: false, error: 'msg91:http_502' });
  });
  it('gives up when the provider is too slow', async () => {
    const slow = jest.fn((_url: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))));
    expect(await sendViaMsg91(config, '+919876543210', OTP, slow as unknown as typeof fetch, 20)).toEqual({ ok: false, error: 'msg91:timeout' });
  });
});
