import { useEffect, useRef, useState } from 'react';

import { pickPlayableSource } from '@/features/for-you/for-you-feed';
import { attachHls, browserCapabilities } from '@/lib/hls-attach';
import { resolveAssetUri } from '@/lib/resolve-asset-uri.web';
import type { FeedVideoProps } from '@/types/for-you';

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
    let attachment: ReturnType<typeof attachHls> | null = null;
    let cancelled = false;
    const markReady = () => {
      if (!cancelled) setIsSourceReady(true);
    };

    if (!playable) {
      callbacks.current.onError();
    } else if (playable.kind === 'hls-js') {
      attachment = attachHls(video, playable.uri, () => callbacks.current.onError());
      void attachment.ready.then((attached) => {
        if (attached) markReady();
      });
    } else {
      const uri = playable.kind === 'file' ? resolveAssetUri(playable.asset) : playable.uri;
      if (uri) {
        video.src = uri;
        void Promise.resolve().then(markReady);
      } else {
        callbacks.current.onError();
      }
    }

    return () => {
      cancelled = true;
      attachment?.destroy();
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
