import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer, type VideoSource } from 'expo-video';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';

import { FOR_YOU_TIMING } from '@/constants/for-you';
import { pickPlayableSource } from '@/features/for-you/for-you-feed';
import type { FeedVideoProps, PlayableSource } from '@/types/for-you';

/** iOS and Android play HLS natively (AVPlayer / ExoPlayer). */
const NATIVE_CAPABILITIES = { nativeHls: true, hlsJs: false } as const;

function toVideoSource(playable: PlayableSource | null): VideoSource {
  if (!playable) return null;
  if (playable.kind === 'file') return typeof playable.asset === 'number' ? playable.asset : { uri: playable.asset };
  return { uri: playable.uri, contentType: 'hls' };
}

// Player properties are native setters; writing them through helpers keeps React Compiler's
// "don't mutate hook results" rule satisfied.
function setPlayerMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

function restartPlayer(player: VideoPlayer) {
  player.currentTime = 0;
}

/** iOS / Android: one expo-video player per mounted card, released when the card leaves the window. */
export function FeedVideo({
  source,
  isActive,
  shouldPlay,
  muted,
  onFirstFrame,
  onProgress,
  onPlayingChange,
  onError,
}: FeedVideoProps) {
  const playable = pickPlayableSource(source, NATIVE_CAPABILITIES);
  const player = useVideoPlayer(toVideoSource(playable), (created) => {
    created.loop = true;
    created.muted = muted;
    created.timeUpdateEventInterval = FOR_YOU_TIMING.progressIntervalSeconds;
  });

  useEffect(() => {
    setPlayerMuted(player, muted);
  }, [player, muted]);

  useEffect(() => {
    // A card that becomes active starts EP 1 from the beginning.
    if (isActive) restartPlayer(player);
  }, [player, isActive]);

  useEffect(() => {
    if (shouldPlay) player.play();
    else player.pause();
  }, [player, shouldPlay]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    onProgress(player.duration > 0 ? currentTime / player.duration : 0);
  });
  useEventListener(player, 'playingChange', ({ isPlaying }) => onPlayingChange(isPlaying));
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') onError();
  });

  const cannotPlay = playable === null;
  useEffect(() => {
    if (cannotPlay) onError();
  }, [cannotPlay, onError]);

  return (
    <VideoView
      player={player}
      nativeControls={false}
      contentFit="cover"
      allowsPictureInPicture={false}
      // Android: the overlay (title, rail) sits on top of a cover-fitted video.
      surfaceType="textureView"
      onFirstFrameRender={onFirstFrame}
      style={StyleSheet.absoluteFill}
    />
  );
}
