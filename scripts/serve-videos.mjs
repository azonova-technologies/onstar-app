/**
 * TEMPORARY local video server (3.1-F / 3.2) until Cloudflare R2 streaming exists.
 * Serves the reference clips with CORS and byte ranges (needed for seeking), using Node only.
 *
 *   npm run videos                      # just the video server
 *   npm run web / npm start             # the app, which starts this server first
 *
 * VIDEO_DIR overrides the folder, VIDEO_PORT the port (default 8090, matching
 * EXPO_PUBLIC_VIDEO_BASE_URL). The clips are never committed.
 */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_VIDEO_DIR = 'D:\\Azonova\\Resources\\Reference videos';
export const DEFAULT_VIDEO_PORT = 8090;

const TYPES = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' };

function headers(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Length, Content-Range',
    'Accept-Ranges': 'bytes',
    ...extra,
  };
}

/** The file a request asks for, or null when it isn't a video inside `dir`. */
function fileFor(dir, url) {
  let name;
  try {
    name = decodeURIComponent(new URL(url, 'http://localhost').pathname.slice(1));
  } catch {
    return null;
  }
  if (!name || name !== basename(name) || !TYPES[extname(name).toLowerCase()]) return null;
  const path = resolve(dir, name);
  if (!path.startsWith(resolve(dir) + sep)) return null;
  try {
    const stats = statSync(path);
    return stats.isFile() ? { path, size: stats.size, type: TYPES[extname(name).toLowerCase()] } : null;
  } catch {
    return null;
  }
}

function handle(dir, request, response) {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, headers({ 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS' }));
    response.end();
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, headers());
    response.end();
    return;
  }
  const file = fileFor(dir, request.url ?? '/');
  if (!file) {
    response.writeHead(404, headers({ 'Content-Type': 'text/plain' }));
    response.end('Not found');
    return;
  }

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
  let start = 0;
  let end = file.size - 1;
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), file.size - 1);
    } else {
      start = Math.max(0, file.size - Number(range[2]));
    }
    if (start > end || start >= file.size) {
      response.writeHead(416, headers({ 'Content-Range': `bytes */${file.size}` }));
      response.end();
      return;
    }
  }

  const partial = Boolean(range && (range[1] || range[2]));
  response.writeHead(
    partial ? 206 : 200,
    headers({
      'Content-Type': file.type,
      'Content-Length': end - start + 1,
      'Cache-Control': 'no-cache',
      ...(partial ? { 'Content-Range': `bytes ${start}-${end}/${file.size}` } : {}),
    }),
  );
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  const stream = createReadStream(file.path, { start, end });
  stream.on('error', () => response.destroy());
  response.on('close', () => stream.destroy());
  stream.pipe(response);
}

/**
 * Starts the server on all interfaces (so phones on the same Wi-Fi can reach it).
 * Resolves 'started', or 'already-running' when the port is taken (e.g. a second app window).
 */
export function startVideoServer({
  dir = process.env.VIDEO_DIR || DEFAULT_VIDEO_DIR,
  port = Number(process.env.VIDEO_PORT) || DEFAULT_VIDEO_PORT,
} = {}) {
  try {
    if (!statSync(dir).isDirectory()) throw new Error('not a folder');
  } catch {
    console.warn(`[videos] Folder not found: ${dir}. Set VIDEO_DIR to the reference videos folder.`);
  }
  return new Promise((resolvePromise, reject) => {
    const server = createServer((request, response) => handle(dir, request, response));
    server.once('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.log(`[videos] Port ${port} is already in use; using the server that's running there.`);
        resolvePromise('already-running');
      } else {
        reject(error);
      }
    });
    server.listen(port, '0.0.0.0', () => {
      console.log(`[videos] Serving ${dir} at http://localhost:${port}`);
      resolvePromise('started');
    });
  });
}

// `node scripts/serve-videos.mjs`: run the server on its own.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startVideoServer().catch((error) => {
    console.error('[videos] Could not start:', error.message);
    process.exit(1);
  });
}

