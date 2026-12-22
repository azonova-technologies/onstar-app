// Cloudflare Stream webhook: sets episodes.video_status / duration_seconds / thumbnail_url by stream_uid.
//
// Deploy with verify_jwt = false (Stream sends no Supabase token); the HMAC signature in the
// `Webhook-Signature` header, checked against STREAM_WEBHOOK_SECRET, is the authentication.
//
// Secrets: STREAM_WEBHOOK_SECRET (returned by Cloudflare when the webhook URL is registered, see
// admin/README.md). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
// Writes use the service role, which bypasses RLS (admin RLS is not involved).
//
// Runs on Deno (Supabase Edge Runtime); left out of the app's tsconfig.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { isMissingColumnError, planWebhookWrite, type EpisodeKeyRow } from './pending-logic.ts';
import {
  isFreshTimestamp,
  mapStreamEvent,
  parseSignatureHeader,
  safeEqual,
  type StreamWebhookPayload,
} from './webhook-logic.ts';

const encoder = new TextEncoder();

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = Deno.env.get('STREAM_WEBHOOK_SECRET') ?? '';
  if (secret === '') {
    console.error('stream-webhook: STREAM_WEBHOOK_SECRET is not set');
    return new Response('Not configured', { status: 500 });
  }

  const body = await request.text();
  const header = parseSignatureHeader(request.headers.get('webhook-signature'));
  if (!header || !isFreshTimestamp(header.time, Math.floor(Date.now() / 1000))) {
    return new Response('Unauthorized', { status: 401 });
  }
  const expected = await hmacHex(secret, `${header.time}.${body}`);
  if (!safeEqual(expected, header.sig)) return new Response('Unauthorized', { status: 401 });

  let payload: StreamWebhookPayload;
  try {
    payload = JSON.parse(body) as StreamWebhookPayload;
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (typeof payload.uid !== 'string' || payload.uid === '') return new Response('Ignored', { status: 200 });

  const update = mapStreamEvent(payload);
  if (!update) return new Response('Ignored', { status: 200 });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return new Response('Not configured', { status: 500 });
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

  // Find the row by pending uid (a replacement waiting to be swapped in) or live uid. Stream uids are hex;
  // reject anything else before it goes into a filter string.
  if (!/^[0-9a-zA-Z_-]{1,64}$/.test(payload.uid)) return new Response('Ignored', { status: 200 });
  const uid = payload.uid;
  let rows: EpisodeKeyRow[] = [];
  let hasPending = true;
  {
    const found = await supabase
      .from('episodes')
      .select('id, video_status, stream_uid, pending_stream_uid')
      .or(`stream_uid.eq.${uid},pending_stream_uid.eq.${uid}`);
    if (found.error && isMissingColumnError(found.error)) {
      // Migration not applied yet: legacy behaviour (match the live uid only).
      hasPending = false;
      const legacy = await supabase.from('episodes').select('id, video_status, stream_uid').eq('stream_uid', uid);
      if (legacy.error) {
        console.error('stream-webhook: lookup failed', legacy.error.message);
        return new Response('Update failed', { status: 500 });
      }
      rows = (legacy.data ?? []).map((r) => ({ ...r, pending_stream_uid: null }));
    } else if (found.error) {
      // 500 makes Stream retry the delivery.
      console.error('stream-webhook: lookup failed', found.error.message);
      return new Response('Update failed', { status: 500 });
    } else {
      rows = found.data ?? [];
    }
  }
  let updated = 0;
  for (const row of rows) {
    const plan = planWebhookWrite(row, uid, update);
    if (!plan) continue; // late or duplicate event for an old/abandoned uid
    // The guard makes the swap atomic: if another event or ticket changed the row meanwhile, 0 rows match.
    const { data, error } = await supabase.from('episodes').update(plan.patch).eq('id', row.id).eq(plan.guard.column, plan.guard.uid).select('id');
    if (error) {
      console.error('stream-webhook: update failed', error.message, hasPending ? '' : '(legacy schema)');
      return new Response('Update failed', { status: 500 });
    }
    updated += data?.length ?? 0;
  }
  // A uid we do not know (for example a video deleted from the admin) is fine: nothing to update.
  return new Response(JSON.stringify({ updated }), { status: 200, headers: { 'content-type': 'application/json' } });
});
