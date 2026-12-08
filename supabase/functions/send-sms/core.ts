// Phone sign-in: the pure part of the `send-sms` Edge Function (Supabase "Send SMS" Auth hook).
//
// No Deno or network code here, so the app's Jest suite tests it
// (src/features/phone-auth/send-sms-function.test.ts). `index.ts` wires the real calls into `handleSendSms`.
//
// Supabase Auth makes the code and checks it; this only delivers it. Order of checks:
//   signature → body → target number → India only → limits (reserved in the database) → MSG91.
// The code is read from the payload, handed to the provider, and never stored, logged or returned.

export const ALLOWED_COUNTRY = '+91';
/** Supabase's hook budget is about 5 s; stay under it so we answer instead of being cut off. */
export const PROVIDER_TIMEOUT_MS = 4000;
/** Standard Webhooks: reject a signed request older (or newer) than this. */
export const SIGNATURE_TOLERANCE_S = 300;

export const DEFAULT_LIMITS = { perHour: 5, perDay: 10, globalDay: 2000 } as const;

export type Limits = { perHour: number; perDay: number; globalDay: number };
export type BlockReason = 'country' | 'number_hour' | 'number_day' | 'global_day';
export type SendSmsErrorCode = 'bad_signature' | 'bad_request' | 'country_not_allowed' | 'rate_limited' | 'provider_failed' | 'not_configured';

export type HookResult = { status: 200; body: Record<string, never> } | { status: number; body: { error: { http_code: number; message: SendSmsErrorCode } } };

/** The parts of Supabase's hook payload that we read. */
export type HookPayload = {
  user?: { id?: unknown; phone?: unknown; new_phone?: unknown; phone_change_sent_at?: unknown; confirmation_sent_at?: unknown };
  sms?: { otp?: unknown; phone?: unknown };
};

export type ProviderResult = { ok: true; messageId: string | null } | { ok: false; error: string };

export type SendSmsDeps = {
  /** Standard Webhooks check of the raw body against its three headers. */
  verifySignature: (body: string, headers: Record<string, string>) => Promise<boolean>;
  /** Keyed hash of the E.164 number (used for per-number limits, never reversible without the key). */
  hashPhone: (e164: string) => Promise<string>;
  limits: Limits;
  reserve: (input: {
    userId: string | null;
    phoneHash: string;
    phoneMasked: string;
    countryCode: string;
    limits: Limits;
  }) => Promise<{ allowed: boolean; reason: BlockReason | null; id: string | null }>;
  logBlocked: (input: { userId: string | null; phoneHash: string; phoneMasked: string; countryCode: string; reason: BlockReason }) => Promise<void>;
  finish: (id: string, outcome: { status: 'sent' | 'failed'; messageId: string | null; error: string | null }) => Promise<void>;
  /** Sends `otp` to `e164`. Must give up by itself after PROVIDER_TIMEOUT_MS. */
  send: (e164: string, otp: string) => Promise<ProviderResult>;
  log: (message: string, detail?: Record<string, unknown>) => void;
};

export function failure(status: number, message: SendSmsErrorCode): HookResult {
  return { status, body: { error: { http_code: status, message } } };
}

/** `+91 •••••••210`: enough for an admin to tell numbers apart, not enough to call anyone. */
export function maskPhone(e164: string): string {
  const country = e164.startsWith(ALLOWED_COUNTRY) ? ALLOWED_COUNTRY : e164.slice(0, 3);
  const rest = e164.slice(country.length);
  return `${country} ${'•'.repeat(Math.max(rest.length - 3, 0))}${rest.slice(-3)}`;
}

/** Supabase stores numbers without the `+`; accept both. Null when it can't be E.164. */
export function toE164(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/^\+/, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}

export function isAllowedCountry(e164: string): boolean {
  // India: +91, then a 10-digit mobile starting 6-9.
  return /^\+91[6-9]\d{9}$/.test(e164);
}

/**
 * Which number the code is for. A number change puts the new number in `new_phone`. `new_phone` can
 * also be left over from an abandoned change, so it only wins when its request is the newer one.
 */
export function targetNumber(user: NonNullable<HookPayload['user']>): string | null {
  const changeSent = typeof user.phone_change_sent_at === 'string' ? Date.parse(user.phone_change_sent_at) : NaN;
  const confirmSent = typeof user.confirmation_sent_at === 'string' ? Date.parse(user.confirmation_sent_at) : NaN;
  const newer = Number.isFinite(changeSent) && (!Number.isFinite(confirmSent) || changeSent >= confirmSent);
  const fresh = typeof user.new_phone === 'string' && user.new_phone !== '' && newer ? toE164(user.new_phone) : null;
  return fresh ?? toE164(user.phone);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function thrown(error: unknown): Record<string, unknown> {
  return error instanceof Error ? { name: error.name } : { name: 'unknown' };
}

/** The whole hook. Never throws; never puts the number or the code in a log line. */
export async function handleSendSms(deps: SendSmsDeps, rawBody: string, headers: Record<string, string>): Promise<HookResult> {
  let verified = false;
  try {
    verified = await deps.verifySignature(rawBody, headers);
  } catch (error) {
    deps.log('send-sms: signature check threw', thrown(error));
  }
  if (!verified) return failure(401, 'bad_signature');

  let payload: HookPayload;
  try {
    payload = JSON.parse(rawBody) as HookPayload;
  } catch {
    return failure(400, 'bad_request');
  }
  const otp = payload.sms?.otp;
  if (!payload.user || typeof otp !== 'string' || !/^\d{6}$/.test(otp)) return failure(400, 'bad_request');
  // Newer Supabase versions say the target in `sms.phone`; older ones only in `user` (see targetNumber).
  const e164 = toE164(payload.sms?.phone) ?? targetNumber(payload.user);
  if (!e164) return failure(400, 'bad_request');

  const userId = typeof payload.user.id === 'string' && UUID.test(payload.user.id) ? payload.user.id : null;
  const phoneMasked = maskPhone(e164);
  const countryCode = e164.startsWith(ALLOWED_COUNTRY) ? ALLOWED_COUNTRY : e164.slice(0, 3);

  try {
    const phoneHash = await deps.hashPhone(e164);

    if (!isAllowedCountry(e164)) {
      await deps.logBlocked({ userId, phoneHash, phoneMasked, countryCode, reason: 'country' });
      return failure(403, 'country_not_allowed');
    }

    const slot = await deps.reserve({ userId, phoneHash, phoneMasked, countryCode, limits: deps.limits });
    if (!slot.allowed || !slot.id) {
      deps.log('send-sms: blocked', { reason: slot.reason });
      return failure(429, 'rate_limited');
    }

    let result: ProviderResult;
    try {
      result = await deps.send(e164, otp);
    } catch (error) {
      result = { ok: false, error: `threw:${error instanceof Error ? error.name : 'unknown'}` };
    }
    await deps.finish(slot.id, result.ok ? { status: 'sent', messageId: result.messageId, error: null } : { status: 'failed', messageId: null, error: result.error });
    if (!result.ok) {
      deps.log('send-sms: provider refused', { error: result.error });
      return failure(502, 'provider_failed');
    }
    return { status: 200, body: {} };
  } catch (error) {
    deps.log('send-sms: failed', thrown(error));
    return failure(500, 'not_configured');
  }
}

// --- Standard Webhooks signature (https://www.standardwebhooks.com) --------------------------------

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function bytesToBase64(bytes: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** `v1,whsec_<base64>` (one secret) or several joined with `|` (rotation) → the raw keys. */
export function secretsFrom(env: string | null | undefined): Uint8Array[] {
  return (env ?? '')
    .split('|')
    .map((part) => part.trim().replace(/^v1,whsec_/, ''))
    .filter(Boolean)
    .flatMap((part) => {
      try {
        return [base64ToBytes(part)];
      } catch {
        return [];
      }
    });
}

export async function verifyWebhook(
  secrets: Uint8Array[],
  body: string,
  headers: Record<string, string>,
  nowSeconds: number,
): Promise<boolean> {
  const id = headers['webhook-id'];
  const timestamp = headers['webhook-timestamp'];
  const signatures = headers['webhook-signature'];
  if (!id || !timestamp || !signatures || secrets.length === 0) return false;
  const sent = Number(timestamp);
  if (!Number.isFinite(sent) || Math.abs(nowSeconds - sent) > SIGNATURE_TOLERANCE_S) return false;

  const given = signatures
    .split(' ')
    .map((entry) => entry.split(','))
    .filter(([version, value]) => version === 'v1' && value)
    .map(([, value]) => value);
  const message = new TextEncoder().encode(`${id}.${timestamp}.${body}`);

  for (const secret of secrets) {
    const key = await crypto.subtle.importKey('raw', secret as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const expected = bytesToBase64(await crypto.subtle.sign('HMAC', key, message));
    if (given.some((value) => sameText(value, expected))) return true;
  }
  return false;
}

/** HMAC-SHA256 of the number with the server secret, as hex. */
export async function hashPhone(pepper: string, e164: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(e164));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Positive whole number from an environment value, else the default. */
export function limitFrom(value: string | null | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function responseParts(result: HookResult): { status: number; headers: Record<string, string>; body: string } {
  return { status: result.status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result.body) };
}
