/**
 * Repairs Stream videos uploaded before APP_PLAYBACK_ORIGINS included the app's real origin.
 *
 * The admin-uploads Edge Function bakes `allowedOrigins` into each video when the direct-upload URL
 * is created; playback from any other host fails CORS, and fixing the secret later does NOT repair
 * videos that already exist. This script adds the missing origins to every video that lacks them.
 *
 *   CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_STREAM_TOKEN=… \
 *     node scripts/fix-stream-allowed-origins.mjs http://localhost:8081 https://app.example.com
 *
 * Dry run by default (prints what would change); pass --apply to write. Origins may be given as
 * URLs or bare hosts; they are stored as hosts, the same way admin-uploads stores them.
 */

const origins = process.argv.slice(2).filter((arg) => arg !== '--apply');
const apply = process.argv.includes('--apply');

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_STREAM_TOKEN;

if (!accountId || !token || origins.length === 0) {
  console.error(
    'Usage: CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_STREAM_TOKEN=… ' +
      'node scripts/fix-stream-allowed-origins.mjs <origin…> [--apply]',
  );
  process.exit(1);
}

const required = origins.map((origin) => {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
});

const api = async (path, options = {}) => {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}${path}`, {
    ...options,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...options.headers },
  });
  const body = await response.json();
  if (!response.ok || body.success === false) {
    throw new Error(`Cloudflare API ${path} failed: ${JSON.stringify(body.errors ?? body)}`);
  }
  return body.result;
};

const videos = await api('/stream');
if (!Array.isArray(videos)) throw new Error('Unexpected response listing videos');

const stale = videos.filter((video) => required.some((host) => !(video.allowedOrigins ?? []).includes(host)));

if (stale.length === 0) {
  console.log(`All ${videos.length} videos already allow: ${required.join(', ')}`);
  process.exit(0);
}

console.log(`${stale.length} of ${videos.length} videos are missing one or more of: ${required.join(', ')}`);
for (const video of stale) {
  const next = [...new Set([...(video.allowedOrigins ?? []), ...required])];
  console.log(`${apply ? 'PATCH' : 'would patch'} ${video.uid}  ${(video.allowedOrigins ?? []).join(', ') || '(none)'} -> ${next.join(', ')}`);
  if (apply) {
    await api(`/stream/${video.uid}`, { method: 'POST', body: JSON.stringify({ allowedOrigins: next }) });
  }
}

if (!apply) console.log('\nDry run. Re-run with --apply to write these changes.');
