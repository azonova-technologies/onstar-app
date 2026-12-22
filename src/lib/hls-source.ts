import { pickPlayableSource } from '@/features/for-you/for-you-feed';
import type { VideoCapabilities } from '@/types/for-you';

/** A Cloudflare Stream playlist (`.m3u8`, with or without a query string). */
export function isHlsUrl(uri: string): boolean {
  return /\.m3u8(?:[?#]|$)/i.test(uri);
}

/** How the Series / Player page feeds one URL to its `<video>` on web. */
export type WebSourceMode = 'direct' | 'hls-js' | 'unsupported';

/**
 * Browsers that play HLS natively, and plain files, take the URL as is (expo-video sets `src`).
 * HLS without native support needs hls.js; with no Media Source Extensions it can't play at all.
 */
export function webSourceMode(source: string | null, capabilities: VideoCapabilities): WebSourceMode {
  if (source === null) return 'direct';
  const hls = isHlsUrl(source);
  const picked = pickPlayableSource({ hlsUrl: hls ? source : null, mp4Url: hls ? null : source }, capabilities);
  if (!picked) return 'unsupported';
  return picked.kind === 'hls-js' ? 'hls-js' : 'direct';
}
