// MSG91 "Flow" API: sends one DLT-approved template to one number.
// https://control.msg91.com/api/v5/flow/ — POST, `authkey` header, JSON body. The template and sender
// are DLT-registered; their ids are server configuration (see index.ts), never in the app.
//
// The OTP goes in as a template variable (default VAR1; the DLT template must have one `{#var#}`).
// MSG91's official API page (control.msg91.com/apidoc/textsms/send-sms-flow.php) names the field
// `flow_id`; their current site examples use `template_id`. Not verifiable without an account, so the
// field name is configuration (MSG91_ID_FIELD, default template_id): set it to flow_id if MSG91 refuses.
// Success is {"type":"success","message":"<request id>"}, refusal {"type":"error","message":"…"}.

// Self-contained on purpose: a `.ts` import would break the app's typecheck, which also compiles the tests.
type ProviderResult = { ok: true; messageId: string | null } | { ok: false; error: string };
const PROVIDER_TIMEOUT_MS = 4000;

export const MSG91_URL = 'https://control.msg91.com/api/v5/flow/';

export type Msg91Config = { authKey: string; templateId: string; senderId: string | null; otpVariable: string; idField: 'template_id' | 'flow_id' };

export function msg91ConfigFrom(env: {
  authKey?: string | null;
  templateId?: string | null;
  senderId?: string | null;
  otpVariable?: string | null;
  idField?: string | null;
}): Msg91Config | null {
  if (!env.authKey || !env.templateId) return null;
  return { authKey: env.authKey, templateId: env.templateId, senderId: env.senderId || null, otpVariable: env.otpVariable || 'VAR1', idField: env.idField === 'flow_id' ? 'flow_id' : 'template_id' };
}

/** MSG91 wants the number as digits with the country code and no `+`. */
export function msg91Body(config: Msg91Config, e164: string, otp: string): Record<string, unknown> {
  return {
    [config.idField]: config.templateId,
    ...(config.senderId ? { sender: config.senderId } : {}),
    short_url: '0',
    recipients: [{ mobiles: e164.replace(/^\+/, ''), [config.otpVariable]: otp }],
  };
}

export async function sendViaMsg91(
  config: Msg91Config,
  e164: string,
  otp: string,
  fetchImpl: typeof fetch,
  timeoutMs = PROVIDER_TIMEOUT_MS,
): Promise<ProviderResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(MSG91_URL, {
      method: 'POST',
      headers: { authkey: config.authKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(msg91Body(config, e164, otp)),
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => null)) as { type?: unknown; message?: unknown } | null;
    // MSG91 answers 200 with {"type":"error"} for refusals (bad template, no balance, DLT mismatch).
    if (response.ok && data?.type === 'success') {
      return { ok: true, messageId: typeof data.message === 'string' ? data.message : null };
    }
    const reason = typeof data?.message === 'string' ? data.message.slice(0, 120) : `http_${response.status}`;
    return { ok: false, error: `msg91:${reason}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.name === 'AbortError' ? 'msg91:timeout' : 'msg91:network' };
  } finally {
    clearTimeout(timer);
  }
}
