import type { VideoCapabilities } from '@/types/for-you';

/** iOS / Android play HLS natively through expo-video; hls.js is web only (see `hls-attach.web.ts`). */
export function browserCapabilities(): VideoCapabilities {
  return { nativeHls: true, hlsJs: false };
}

export type HlsAttachment = { ready: Promise<boolean>; destroy: () => void };

export function attachHls(_video: unknown, _uri: string, onFatal: () => void): HlsAttachment {
  onFatal();
  return { ready: Promise.resolve(false), destroy: () => undefined };
}
