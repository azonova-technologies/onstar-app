/**
 * TEMPORARY video source (3.1-F). Episodes cycle through reference clips served from a local
 * static server. Cloudflare R2 will replace only this file and `EXPO_PUBLIC_VIDEO_BASE_URL`.
 *
 * Phones can't reach the PC's `localhost`: set the variable to the PC's LAN IP, e.g.
 * `http://192.168.1.20:8090`.
 */

/** The 9:16 clips in `D:\Azonova\Resources\Reference videos` (never committed). */
export const REFERENCE_VIDEO_FILES = ['101627-video-720.mp4', '12618444_1080_1920_60fps.mp4'] as const;

/** Used when the env value is missing: the local server on this machine. */
export const DEFAULT_VIDEO_BASE_URL = 'http://localhost:8090';

/** The configured base URL without a trailing slash. Expo inlines `EXPO_PUBLIC_*` at build time. */
export function videoBaseUrl(configured: string | undefined = process.env.EXPO_PUBLIC_VIDEO_BASE_URL): string {
  const trimmed = configured?.trim();
  return (trimmed ? trimmed : DEFAULT_VIDEO_BASE_URL).replace(/\/+$/, '');
}

/** Stable small number per series, so different series start on different clips. */
function seriesOffset(seriesId: string): number {
  let sum = 0;
  for (let index = 0; index < seriesId.length; index += 1) sum = (sum + seriesId.charCodeAt(index)) % 9973;
  return sum;
}

/** Index into `files` for an episode: the series' offset plus the episode, wrapping around. */
export function referenceClipIndex(seriesId: string, episodeNumber: number, fileCount: number): number {
  const step = Math.max(1, Math.floor(episodeNumber)) - 1;
  return (seriesOffset(seriesId) + step) % fileCount;
}

/** MP4 URL of one episode. Neighbouring episodes always get different clips when there are two or more. */
export function episodeVideoUrl(
  seriesId: string,
  episodeNumber: number,
  baseUrl: string = videoBaseUrl(),
  files: readonly string[] = REFERENCE_VIDEO_FILES,
): string {
  const file = files[referenceClipIndex(seriesId, episodeNumber, files.length)];
  return `${baseUrl}/${encodeURIComponent(file)}`;
}
