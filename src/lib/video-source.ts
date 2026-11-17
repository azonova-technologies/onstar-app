/**
 * TEMPORARY video source (3.1-F). Episodes cycle through reference clips served from a local
 * static server. Cloudflare R2 will replace only this file and `EXPO_PUBLIC_VIDEO_BASE_URL`.
 *
 * Phones can't reach the PC's `localhost`: set the variable to the PC's LAN IP, e.g.
 * `http://192.168.1.20:8090`. When it's unset, phones in development use the PC address Expo Go
 * already connects to (`devServerHost`).
 */

import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { catalogueSource } from '@/lib/catalogue-source';
import { streamHlsUrl } from '@/lib/stream';

/** The 9:16 clips in `D:\Azonova\Resources\Reference videos` (never committed). */
export const REFERENCE_VIDEO_FILES = ['101627-video-720.mp4', '12618444_1080_1920_60fps.mp4'] as const;

/** Used when the env value is missing: the local server on this machine. */
export const DEFAULT_VIDEO_BASE_URL = 'http://localhost:8090';

/** Port of the local video server (`scripts/serve-videos.mjs`). */
export const LOCAL_VIDEO_PORT = 8090;

/**
 * Phones in development: the PC address Expo Go loaded the app from (`hostUri`, e.g.
 * `192.168.1.33:8081`), so the same PC's video server is reachable without any setting.
 * Undefined on web and in release builds, where `localhost` (or the env value) is used.
 */
export function devServerHost(): string | undefined {
  if (Platform.OS === 'web' || !__DEV__) return undefined;
  return Constants.expoConfig?.hostUri ?? undefined;
}

/** `http://<PC>:8090` from a `hostUri` like `192.168.1.33:8081`; null when there's no usable host. */
export function localVideoBaseUrl(hostUri: string | undefined): string | null {
  const host = hostUri?.trim().split('/')[0]?.replace(/:\d+$/, '');
  return host ? `http://${host}:${LOCAL_VIDEO_PORT}` : null;
}

/**
 * The base URL without a trailing slash. Expo inlines `EXPO_PUBLIC_*` at build time.
 * Order: `EXPO_PUBLIC_VIDEO_BASE_URL`, then the PC's address on phones in development, then localhost.
 */
export function videoBaseUrl(
  configured: string | undefined = process.env.EXPO_PUBLIC_VIDEO_BASE_URL,
  hostUri: string | undefined = devServerHost(),
): string {
  const trimmed = configured?.trim();
  return (trimmed ? trimmed : (localVideoBaseUrl(hostUri) ?? DEFAULT_VIDEO_BASE_URL)).replace(/\/+$/, '');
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

/**
 * What the Series page and the Player play for one episode.
 * - An episode with a Stream video id: its HLS playlist (Safari, iOS, Android and current Chrome / Edge play it natively).
 * - Sample mode: a reference clip (`episodeVideoUrl`), as before.
 * - Live mode without a video (or without `EXPO_PUBLIC_STREAM_CUSTOMER_CODE`): null, so the player shows
 *   its error state instead of quietly playing a sample clip.
 */
export function episodePlayUrl(seriesId: string, episodeNumber: number, streamUid?: string | null): string | null {
  if (streamUid) return streamHlsUrl(streamUid);
  return catalogueSource() === 'mock' ? episodeVideoUrl(seriesId, episodeNumber) : null;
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
