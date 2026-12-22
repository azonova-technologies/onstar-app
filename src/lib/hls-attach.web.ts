import type HlsInstance from 'hls.js';

import type { VideoCapabilities } from '@/types/for-you';

const HLS_MIME = 'application/vnd.apple.mpegurl';

/** Safari (and some newer Chrome builds) play HLS in `<video>`; elsewhere hls.js needs MSE. */
export function browserCapabilities(): VideoCapabilities {
  if (typeof document === 'undefined') return { nativeHls: false, hlsJs: false };
  const probe = document.createElement('video');
  const hasMse = typeof window !== 'undefined' && ('MediaSource' in window || 'ManagedMediaSource' in window);
  return { nativeHls: probe.canPlayType(HLS_MIME) !== '', hlsJs: hasMse };
}

export type HlsAttachment = {
  /** True once hls.js is attached to the element; false when it was cancelled or failed to load. */
  ready: Promise<boolean>;
  /** Detaches and frees hls.js (safe before `ready` settles). */
  destroy: () => void;
};

/** Loads hls.js on demand and plays `uri` in `video`. `onFatal` runs for a fatal hls.js error or a failed load. */
export function attachHls(video: HTMLVideoElement, uri: string, onFatal: () => void): HlsAttachment {
  let hls: HlsInstance | null = null;
  let cancelled = false;
  const ready = import('hls.js')
    .then(({ default: HlsPlayer }) => {
      if (cancelled) return false;
      hls = new HlsPlayer({ maxBufferLength: 12, capLevelToPlayerSize: true });
      hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
        if (data.fatal) onFatal();
      });
      hls.loadSource(uri);
      hls.attachMedia(video);
      return true;
    })
    .catch(() => {
      if (!cancelled) onFatal();
      return false;
    });
  return {
    ready,
    destroy: () => {
      cancelled = true;
      hls?.destroy();
      hls = null;
    },
  };
}
