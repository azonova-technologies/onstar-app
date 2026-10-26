import type HlsInstance from 'hls.js';
import { useEffect, useRef, useState } from 'react';

import { pickPlayableSource } from '@/features/for-you/for-you-feed';
import { resolveAssetUri } from '@/lib/resolve-asset-uri.web';
import type { FeedVideoProps, VideoCapabilities } from '@/types/for-you';

const HLS_MIME = 'application/vnd.apple.mpegurl';

/** Safari (and some newer Chrome builds) play HLS in `<video>`; elsewhere hls.js needs MSE. */
function browserCapabilities(): VideoCapabilities {
  if (typeof document === 'undefined') return { nativeHls: false, hlsJs: false };
  const probe = document.createElement('video');
  const hasMse = typeof window !== 'undefined' && ('MediaSource' in window || 'ManagedMediaSource' in window);
  return { nativeHls: probe.canPlayType(HLS_MIME) !== '', hlsJs: hasMse };
}

const isAutoplayBlocked = (error: unknown) => error instanceof Error && error.name === 'NotAllowedError';
// play() is interrupted by a pause() or a new source: expected while swiping.
const isInterrupted = (error: unknown) => error instanceof Error && error.name === 'AbortError';

/**
 * Web: a plain `<video>` element. HLS plays natively where the browser can, through hls.js
 * (loaded only when needed) where it can't, and the MP4 otherwise. Not expo-video's web player:
 * that one hides a blocked autoplay (an unhandled promise) and owns `src`, so hls.js can't attach.
 */
export function FeedVideo({
  source,
  isActive,
  shouldPlay,
  muted,
  onFirstFrame,
  onProgress,
  onPlayingChange,
  onAutoplayBlocked,
  onError,
}: FeedVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isSourceReady, setIsSourceReady] = useState(false);
  const callbacks = useRef({ onError, onAutoplayBlocked });

  useEffect(() => {
    callbacks.current = { onError, onAutoplayBlocked };
  });

  // Attach the source; detach it on unmount so the browser frees the decoder and buffers.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const playable = pickPlayableSource(source, browserCapabilities());
    let hls: HlsInstance | null = null;
    let cancelled = false;

    if (!playable) {
      callbacks.current.onError();
    } else if (playable.kind === 'hls-js') {
      import('hls.js')
        .then(({ default: HlsPlayer }) => {
          if (cancelled) return;
          hls = new HlsPlayer({ maxBufferLength: 12, capLevelToPlayerSize: true });
          hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
            if (data.fatal) callbacks.current.onError();
          });
          hls.loadSource(playable.uri);
          hls.attachMedia(video);
          setIsSourceReady(true);
        })
        .catch(() => callbacks.current.onError());
    } else {
      const uri = playable.kind === 'file' ? resolveAssetUri(playable.asset) : playable.uri;
      if (uri) {
        video.src = uri;
        setIsSourceReady(true);
      } else {
        callbacks.current.onError();
      }
    }

    return () => {
      cancelled = true;
      hls?.destroy();
      video.pause();
      video.removeAttribute('src');
      video.load();
      setIsSourceReady(false);
    };
  }, [source]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    if (isActive && videoRef.current) videoRef.current.currentTime = 0;
  }, [isActive]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isSourceReady) return;
    if (!shouldPlay) {
      video.pause();
      return;
    }
    video.play().catch((error: unknown) => {
      // Browsers refuse to start with sound before the user interacts: ask the screen to mute.
      if (isAutoplayBlocked(error) && !video.muted) callbacks.current.onAutoplayBlocked();
      else if (!isInterrupted(error) && !isAutoplayBlocked(error)) callbacks.current.onError();
    });
  }, [shouldPlay, muted, isSourceReady]);

  return (
    <video
      ref={videoRef}
      aria-hidden
      tabIndex={-1}
      playsInline
      loop
      muted={muted}
      preload="auto"
      disablePictureInPicture
      controls={false}
      onLoadedData={onFirstFrame}
      onTimeUpdate={(event) => {
        const { currentTime, duration } = event.currentTarget;
        onProgress(Number.isFinite(duration) && duration > 0 ? currentTime / duration : 0);
      }}
      onPlay={() => onPlayingChange(true)}
      onPause={() => onPlayingChange(false)}
      onError={() => onError()}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        backgroundColor: 'transparent',
      }}
    />
  );
}
