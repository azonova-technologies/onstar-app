// Pure validation for the admin-uploads function (tested from admin/src/lib/upload-rules.test.ts).

export const POSTER_MAX_BYTES = 2 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 200 * 1024 * 1024; // Stream's limit for a basic direct upload
export const VIDEO_MAX_SECONDS = 300;

export const POSTER_TYPES: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export type UploadRequest =
  | { kind: 'video'; seriesId: string; episodeId: string; fileName: string; fileSize: number }
  | { kind: 'poster'; seriesId: string; contentType: string; fileSize: number };

export type ParseResult = { ok: true; request: UploadRequest } | { ok: false; message: string };

const SERIES_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseUploadRequest(raw: unknown): ParseResult {
  if (!isRecord(raw)) return { ok: false, message: 'Invalid request body' };
  const { kind, seriesId, fileSize } = raw;
  if (typeof seriesId !== 'string' || !SERIES_ID.test(seriesId)) return { ok: false, message: 'Invalid series id' };
  if (typeof fileSize !== 'number' || !Number.isFinite(fileSize) || fileSize <= 0) {
    return { ok: false, message: 'Invalid file size' };
  }

  if (kind === 'video') {
    const { episodeId, fileName } = raw;
    if (typeof episodeId !== 'string' || !UUID.test(episodeId)) return { ok: false, message: 'Invalid episode id' };
    if (typeof fileName !== 'string' || fileName === '' || fileName.length > 255) return { ok: false, message: 'Invalid file name' };
    if (fileSize > VIDEO_MAX_BYTES) return { ok: false, message: 'The video is larger than 200 MB' };
    return { ok: true, request: { kind, seriesId, episodeId, fileName, fileSize } };
  }

  if (kind === 'poster') {
    const { contentType } = raw;
    if (typeof contentType !== 'string' || !(contentType in POSTER_TYPES)) {
      return { ok: false, message: 'Posters must be JPG, PNG or WebP' };
    }
    if (fileSize > POSTER_MAX_BYTES) return { ok: false, message: 'The poster is larger than 2 MB' };
    return { ok: true, request: { kind, seriesId, contentType, fileSize } };
  }

  return { ok: false, message: 'Unknown upload kind' };
}

/** Object key for a poster: `posters/<series>/<timestamp>.<ext>` (a new key per upload avoids stale caches). */
export function posterKey(seriesId: string, contentType: string, nowMs: number): string {
  const extension = POSTER_TYPES[contentType];
  if (!extension) throw new Error('Unsupported poster type');
  return `posters/${seriesId}/${nowMs}.${extension}`;
}

export function publicUrlFor(baseUrl: string, key: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${key}`;
}
