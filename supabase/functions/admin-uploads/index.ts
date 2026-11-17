// admin-uploads: the only place the admin app gets Cloudflare access.
//   POST { kind: 'video',  seriesId, episodeId, fileName, fileSize }
//        -> asks Stream for a one-time direct-upload URL, stores stream_uid on the episode
//           (video_status 'uploading', upload_started_at now) and returns { uploadUrl, uid }.
//   POST { kind: 'poster', seriesId, contentType, fileSize }
//        -> returns a 10-minute signed R2 PUT URL plus the public URL: { uploadUrl, publicUrl, key }.
// The browser never sees a Cloudflare credential. Callers must be signed in AND pass public.is_admin().
//
// Secrets: CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_STREAM_TOKEN, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
// R2_BUCKET, R2_PUBLIC_BASE_URL, ADMIN_ALLOWED_ORIGINS (comma separated, default http://localhost:5173).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
//
// Runs on Deno (Supabase Edge Runtime); left out of the app's tsconfig.

import { AwsClient } from 'npm:aws4fetch@1.0.20';
import { createClient } from 'npm:@supabase/supabase-js@2';

import { parseUploadRequest, posterKey, publicUrlFor, VIDEO_MAX_SECONDS } from './upload-rules.ts';

function allowedOrigins(): string[] {
  return (Deno.env.get('ADMIN_ALLOWED_ORIGINS') ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/** Origins of the player app, comma separated in APP_PLAYBACK_ORIGINS (default: Expo web dev server). */
function playbackOrigins(): string[] {
  return (Deno.env.get('APP_PLAYBACK_ORIGINS') ?? 'http://localhost:8081')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') ?? '';
  const allowed = allowedOrigins().includes(origin) ? origin : (allowedOrigins()[0] ?? '');
  return {
    'access-control-allow-origin': allowed,
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
    'access-control-allow-methods': 'POST, OPTIONS',
    vary: 'origin',
  };
}

function json(request: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(request), 'content-type': 'application/json' },
  });
}

function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, 405, { error: 'Method not allowed' });

  // 1. Who is calling? A signed-in user whose email is in the admins allowlist.
  const authorization = request.headers.get('authorization') ?? '';
  const supabaseUrl = requiredEnv('SUPABASE_URL');
  const service = createClient(supabaseUrl, requiredEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const jwt = authorization.replace(/^Bearer\s+/i, '');
  const { data: userData, error: userError } = await service.auth.getUser(jwt);
  if (userError || !userData.user) {
    console.error('admin-uploads: getUser failed', userError?.message ?? 'no user', 'token length', jwt.length);
    return json(request, 401, { error: 'Not signed in' });
  }
  const email = userData.user.email?.toLowerCase() ?? '';
  const { data: adminRow, error: adminError } = await service.from('admins').select('email').eq('email', email).maybeSingle();
  if (adminError || !adminRow) {
    console.error('admin-uploads: not an admin', adminError?.message ?? email);
    return json(request, 403, { error: 'Not an admin' });
  }

  // 2. What do they want?
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(request, 400, { error: 'Invalid JSON' });
  }
  const parsed = parseUploadRequest(body);
  if (!parsed.ok) return json(request, 400, { error: parsed.message });
  const upload = parsed.request;

  try {
    if (upload.kind === 'video') {
      const accountId = requiredEnv('CLOUDFLARE_ACCOUNT_ID');
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/direct_upload`, {
        method: 'POST',
        headers: { authorization: `Bearer ${requiredEnv('CLOUDFLARE_STREAM_TOKEN')}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          maxDurationSeconds: VIDEO_MAX_SECONDS,
          expiry: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          creator: userData.user.id,
          // The admin site uploads; the player app (Expo web on :8081 in dev) plays. Stream answers CORS only for these hosts.
          allowedOrigins: [...new Set([...allowedOrigins(), ...playbackOrigins()].map((origin) => new URL(origin).host))],
          meta: { name: upload.fileName, seriesId: upload.seriesId, episodeId: upload.episodeId },
        }),
      });
      const result = (await response.json()) as { success?: boolean; result?: { uploadURL?: string; uid?: string }; errors?: { message?: string }[] };
      const uploadUrl = result.result?.uploadURL;
      const uid = result.result?.uid;
      if (!response.ok || !result.success || !uploadUrl || !uid) {
        console.error('admin-uploads: Stream direct_upload failed', response.status, JSON.stringify(result.errors ?? []));
        const quotaExceeded = (result.errors ?? []).some((e) => (e as { code?: number }).code === 10011);
        return json(request, 502, {
          error: quotaExceeded
            ? 'Cloudflare Stream has no storage available (quota exceeded or not purchased). Add Stream storage in the Cloudflare dashboard, then retry.'
            : 'Cloudflare Stream refused the upload request',
        });
      }

      const { data: updated, error: updateError } = await service
        .from('episodes')
        .update({ stream_uid: uid, video_status: 'uploading', upload_started_at: new Date().toISOString(), error_reason: null, duration_seconds: null, thumbnail_url: null })
        .eq('id', upload.episodeId)
        .eq('series_id', upload.seriesId)
        .select('id');
      if (updateError || !updated || updated.length !== 1) {
        console.error('admin-uploads: episode update failed', updateError?.message ?? 'no matching episode');
        return json(request, 404, { error: 'Episode not found' });
      }
      return json(request, 200, { uploadUrl, uid });
    }

    const r2 = new AwsClient({
      accessKeyId: requiredEnv('R2_ACCESS_KEY_ID'),
      secretAccessKey: requiredEnv('R2_SECRET_ACCESS_KEY'),
      service: 's3',
      region: 'auto',
    });
    const key = posterKey(upload.seriesId, upload.contentType, Date.now());
    const objectUrl = `https://${requiredEnv('CLOUDFLARE_ACCOUNT_ID')}.r2.cloudflarestorage.com/${requiredEnv('R2_BUCKET')}/${key}?X-Amz-Expires=600`;
    const signed = await r2.sign(new Request(objectUrl, { method: 'PUT', headers: { 'content-type': upload.contentType } }), {
      aws: { signQuery: true },
    });
    return json(request, 200, {
      uploadUrl: signed.url,
      publicUrl: publicUrlFor(requiredEnv('R2_PUBLIC_BASE_URL'), key),
      key,
    });
  } catch (error) {
    console.error('admin-uploads:', error instanceof Error ? error.message : error);
    return json(request, 500, { error: 'Upload service is not configured' });
  }
});
