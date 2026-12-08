// Phone sign-in: the Supabase "Send SMS" Auth hook (Edge Function `send-sms`).
//
// Called by Supabase Auth, not by a user, so there is no user token: deploy with `verify_jwt = false`
// (supabase/config.toml) and rely on the Standard Webhooks signature checked in ./core.ts.
//
// Secrets (Supabase dashboard → Edge Functions → Secrets; never in git or EXPO_PUBLIC_*):
//   SEND_SMS_HOOK_SECRETS   v1,whsec_… (the hook secret the dashboard shows)
//   SMS_HASH_PEPPER         long random string; keys the per-number hash
//   MSG91_AUTHKEY, MSG91_TEMPLATE_ID, MSG91_SENDER_ID (optional if the flow fixes it), MSG91_OTP_VAR (default VAR1), MSG91_ID_FIELD (template_id | flow_id)
//   SMS_LIMIT_PER_HOUR (5), SMS_LIMIT_PER_DAY (10), SMS_DAILY_CAP (2000): optional, defaults in brackets
//   SMS_DRY_RUN=1           log as sent without calling MSG91 (staging only, until DLT is registered)
//   SUPABASE_URL and the service key are provided by the platform.
//
// All rules live in ./core.ts (tested in Jest). Runs on Deno; left out of the app's tsconfig.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { serviceKeyFrom } from '../delete-account/core.ts';
import {
  DEFAULT_LIMITS,
  handleSendSms,
  hashPhone,
  limitFrom,
  responseParts,
  secretsFrom,
  verifyWebhook,
  type SendSmsDeps,
} from './core.ts';
import { msg91ConfigFrom, sendViaMsg91 } from './msg91.ts';

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return new Response('method not allowed', { status: 405 });

  const url = Deno.env.get('SUPABASE_URL');
  const key = serviceKeyFrom({
    serviceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    secretKeys: Deno.env.get('SUPABASE_SECRET_KEYS'),
  });
  const pepper = Deno.env.get('SMS_HASH_PEPPER');
  const secrets = secretsFrom(Deno.env.get('SEND_SMS_HOOK_SECRETS'));
  const dryRun = Deno.env.get('SMS_DRY_RUN') === '1';
  const msg91 = msg91ConfigFrom({
    authKey: Deno.env.get('MSG91_AUTHKEY'),
    templateId: Deno.env.get('MSG91_TEMPLATE_ID'),
    senderId: Deno.env.get('MSG91_SENDER_ID'),
    otpVariable: Deno.env.get('MSG91_OTP_VAR'),
    idField: Deno.env.get('MSG91_ID_FIELD'),
  });
  const log = (message: string, detail?: Record<string, unknown>) => console.error(message, JSON.stringify(detail ?? {}));

  if (!url || !key || !pepper || secrets.length === 0 || (!msg91 && !dryRun)) {
    log('send-sms: not configured', { db: Boolean(url && key), pepper: Boolean(pepper), hookSecret: secrets.length > 0, provider: Boolean(msg91), dryRun });
    return respond({ status: 500, body: { error: { http_code: 500, message: 'not_configured' } } });
  }

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

  const deps: SendSmsDeps = {
    verifySignature: (body, headers) => verifyWebhook(secrets, body, headers, Math.floor(Date.now() / 1000)),
    hashPhone: (e164) => hashPhone(pepper, e164),
    limits: {
      perHour: limitFrom(Deno.env.get('SMS_LIMIT_PER_HOUR'), DEFAULT_LIMITS.perHour),
      perDay: limitFrom(Deno.env.get('SMS_LIMIT_PER_DAY'), DEFAULT_LIMITS.perDay),
      globalDay: limitFrom(Deno.env.get('SMS_DAILY_CAP'), DEFAULT_LIMITS.globalDay),
    },
    reserve: async ({ userId, phoneHash, phoneMasked, countryCode, limits }) => {
      const { data, error } = await admin.rpc('reserve_sms_send', {
        p_user_id: userId,
        p_phone_hash: phoneHash,
        p_phone_masked: phoneMasked,
        p_country_code: countryCode,
        p_per_hour: limits.perHour,
        p_per_day: limits.perDay,
        p_global_day: limits.globalDay,
      });
      if (error) throw new Error('reserve failed');
      return { allowed: data.allowed === true, reason: data.reason ?? null, id: data.id ?? null };
    },
    logBlocked: async ({ userId, phoneHash, phoneMasked, countryCode, reason }) => {
      await admin.rpc('log_blocked_sms', {
        p_user_id: userId,
        p_phone_hash: phoneHash,
        p_phone_masked: phoneMasked,
        p_country_code: countryCode,
        p_reason: reason,
      });
    },
    finish: async (id, outcome) => {
      const { error } = await admin.rpc('finish_sms_send', {
        p_id: id,
        p_status: outcome.status,
        p_provider_message_id: outcome.messageId,
        p_error: outcome.error,
      });
      if (error) log('send-sms: could not record the outcome', { code: error.code });
    },
    send: async (e164, otp) => {
      if (dryRun) return { ok: true, messageId: 'dry-run' };
      return sendViaMsg91(msg91!, e164, otp, fetch);
    },
    log,
  };

  const body = await request.text();
  return respond(await handleSendSms(deps, body, Object.fromEntries(request.headers)));
});

function respond(result: Parameters<typeof responseParts>[0]): Response {
  const { status, headers, body } = responseParts(result);
  return new Response(body, { status, headers });
}
