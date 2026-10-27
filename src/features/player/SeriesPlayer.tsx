import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { FullscreenIcon } from '@/components/icons/FullscreenIcon';
import { PlayPauseGlyph } from '@/components/icons/PlayPauseGlyph';
import { PLAYER_COLORS, PLAYER_COPY, PLAYER_SEEK_SECONDS, SERIES_COPY, SERIES_LAYOUT, SERIES_TIMING } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { clampSeek, formatTime, fractionAt, nextSpeed } from '@/features/player/player-controls';
import { usePlayerKeyboard } from '@/features/player/use-player-keyboard';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PlaybackSpeed, PlayerKeyAction } from '@/types/series';

const IS_WEB = Platform.OS === 'web';

export type SeriesPlayerVariant =
  /** Desktop page 8: play/pause, scrubber, time, speed, CC, Auto, full screen. */
  | 'full'
  /** Phone `/player/[id]`: play/pause, scrubber and time. */
  | 'minimal'
  /** Phone cover trailer: muted, looping, no controls, hidden from assistive tech (3.1-K). */
  | 'background';

export type SeriesPlayerProps = {
  /** MP4 URL from `episodeVideoUrl`, or null when there is nothing to play. */
  source: string | null;
  variant: SeriesPlayerVariant;
  /** Start playing as soon as the episode loads. */
  autoPlay: boolean;
  /** Hold playback while another screen covers this one or the app is in the background. */
  suspended?: boolean;
  /** Name of the player region, e.g. "Title, episode 12 player". */
  label: string;
  /**
   * The episode finished. Return true when the caller moved on to an episode that should keep
   * playing (desktop autoplays the next unlocked one, 3.1-H); false to stop.
   */
  onEnded?: () => boolean;
  /** The video failed (the cover swaps to a static image). Player variants also show their own retry. */
  onError?: () => void;
  /** CC and Auto aren't built yet: the caller shows the toast. */
  onComingSoon?: (message: string) => void;
  /** Desktop keyboard shortcuts (3.1-I). ↑ / ↓ call these. */
  keyboard?: { enabled: boolean; onPreviousEpisode: () => void; onNextEpisode: () => void };
  testID?: string;
};

type VideoViewHandle = {
  enterFullscreen: () => Promise<void>;
  /** Web only: the `<video>` element. */
  nativeRef?: RefObject<HTMLVideoElement | null>;
};

// Player properties are native setters; writing them through helpers keeps React Compiler's
// "don't mutate hook results" rule satisfied (as in 2.2's FeedVideo).
function setRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}
function setTime(player: VideoPlayer, seconds: number) {
  player.currentTime = seconds;
}

/**
 * Starts playback. On web the `<video>` is played directly so a browser that blocks autoplay
 * rejects a promise we can catch (expo-video's own `play()` leaves it unhandled).
 */
function startPlayback(player: VideoPlayer, view: VideoViewHandle | null, onBlocked: () => void) {
  const element = view?.nativeRef?.current;
  if (IS_WEB && element) {
    element.play()?.catch(() => onBlocked());
    return;
  }
  player.play();
}

/**
 * One shared expo-video player for the Series page (desktop inline, phone cover) and the
 * phone Player route; 3.2 builds on it (3.1-G). Speed and play intent survive episode changes.
 */
export function SeriesPlayer(props: SeriesPlayerProps) {
  const { source, autoPlay } = props;
  const [attempt, setAttempt] = useState(0);
  const [wantsPlay, setWantsPlay] = useState(autoPlay);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  return (
    <PlayerSurface
      // A new episode (or a retry) gets a fresh player, so its time and errors start clean.
      key={`${source ?? 'none'}#${attempt}`}
      {...props}
      wantsPlay={wantsPlay}
      setWantsPlay={setWantsPlay}
      speed={speed}
      setSpeed={setSpeed}
      onRetry={() => {
        setWantsPlay(true);
        setAttempt((value) => value + 1);
      }}
    />
  );
}

type PlayerSurfaceProps = SeriesPlayerProps & {
  wantsPlay: boolean;
  setWantsPlay: (value: boolean) => void;
  speed: PlaybackSpeed;
  setSpeed: (value: PlaybackSpeed) => void;
  onRetry: () => void;
};

function PlayerSurface({
  source,
  variant,
  label,
  onEnded,
  onError,
  onComingSoon,
  keyboard,
  testID,
  suspended = false,
  wantsPlay,
  setWantsPlay,
  speed,
  setSpeed,
  onRetry,
}: PlayerSurfaceProps) {
  const isBackground = variant === 'background';
  const viewRef = useRef<VideoViewHandle | null>(null);
  const regionRef = useRef<View | null>(null);
  const [failed, setFailed] = useState(source === null);
  const [position, setPosition] = useState({ time: 0, duration: 0 });

  const player = useVideoPlayer(source, (created) => {
    created.loop = isBackground;
    created.muted = isBackground;
    created.playbackRate = speed;
    created.timeUpdateEventInterval = SERIES_TIMING.progressIntervalSeconds;
  });

  useEffect(() => {
    if (failed) return;
    if (wantsPlay && !suspended) startPlayback(player, viewRef.current, () => setWantsPlay(false));
    else player.pause();
  }, [player, wantsPlay, suspended, failed, setWantsPlay]);

  useEffect(() => {
    setRate(player, speed);
  }, [player, speed]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    setPosition({ time: currentTime, duration: player.duration });
  });
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay') setPosition((previous) => ({ ...previous, duration: player.duration }));
    if (status === 'error') {
      setFailed(true);
      onError?.();
    }
  });
  useEventListener(player, 'playToEnd', () => {
    if (isBackground) return;
    setPosition((previous) => ({ ...previous, time: previous.duration }));
    setWantsPlay(onEnded?.() ?? false);
  });

  const reportedMissing = useRef(false);
  useEffect(() => {
    if (source === null && !reportedMissing.current) {
      reportedMissing.current = true;
      onError?.();
    }
  }, [source, onError]);

  const seekTo = (seconds: number) => {
    setTime(player, seconds);
    setPosition((previous) => ({ ...previous, time: seconds }));
  };
  const seekBy = (delta: number) => seekTo(clampSeek(player.currentTime, delta, player.duration));
  const togglePlay = () => setWantsPlay(!wantsPlay);

  usePlayerKeyboard(keyboard?.enabled ?? false, regionRef, (action: PlayerKeyAction) => {
    if (action === 'togglePlay') togglePlay();
    if (action === 'seekBack') seekBy(-PLAYER_SEEK_SECONDS);
    if (action === 'seekForward') seekBy(PLAYER_SEEK_SECONDS);
    if (action === 'previousEpisode') keyboard?.onPreviousEpisode();
    if (action === 'nextEpisode') keyboard?.onNextEpisode();
  });

  const video = source ? (
    <VideoView
      ref={viewRef as never}
      player={player}
      nativeControls={false}
      contentFit={isBackground ? 'cover' : 'contain'}
      allowsPictureInPicture={false}
      surfaceType="textureView"
      style={StyleSheet.absoluteFill}
    />
  ) : null;

  if (isBackground) {
    return (
      <View
        testID={testID}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.stage}>
        {failed ? null : video}
      </View>
    );
  }

  const elapsed = formatTime(position.time);
  const total = formatTime(position.duration);

  return (
    <View ref={regionRef} testID={testID} role="group" aria-label={label} style={styles.stage}>
      {failed ? null : video}
      {failed ? null : (
        <Pressable
          testID="player-tap-surface"
          onPress={togglePlay}
          {...(IS_WEB
            ? // Mouse / touch only on web: keyboard users have the Play button and Space.
              { focusable: false, tabIndex: -1 as const, 'aria-hidden': true }
            : { accessible: false, importantForAccessibility: 'no' as const })}
          style={styles.tapSurface}
        />
      )}

      {failed ? (
        <View style={styles.errorBox}>
          <Text role="alert" style={styles.errorText}>
            {PLAYER_COPY.cantPlay}
          </Text>
          <ControlButton label={PLAYER_COPY.retry} onPress={onRetry} outlined>
            <Text style={styles.controlText}>{PLAYER_COPY.retry}</Text>
          </ControlButton>
        </View>
      ) : (
        <View style={styles.bar}>
          <ScrubBar time={position.time} duration={position.duration} onSeek={seekTo} onStep={seekBy} />
          <View style={styles.controlsRow}>
            <ControlButton
              testID="player-play-pause"
              label={wantsPlay ? PLAYER_COPY.pause : PLAYER_COPY.play}
              onPress={togglePlay}>
              <PlayPauseGlyph color={PLAYER_COLORS.text} size={20} kind={wantsPlay ? 'pause' : 'play'} />
            </ControlButton>
            <Text
              testID="player-time"
              aria-label={PLAYER_COPY.timeLabel(elapsed, total)}
              style={[styles.controlText, styles.time]}>
              {PLAYER_COPY.time(elapsed, total)}
            </Text>
            {variant === 'full' ? (
              <View style={styles.trailing}>
                <ControlButton
                  testID="player-speed"
                  label={PLAYER_COPY.speedLabel(speed)}
                  outlined
                  onPress={() => setSpeed(nextSpeed(speed))}>
                  <Text style={styles.controlText}>{PLAYER_COPY.speed(speed)}</Text>
                </ControlButton>
                <ControlButton
                  label={PLAYER_COPY.captionsLabel}
                  outlined
                  onPress={() => onComingSoon?.(SERIES_COPY.captionsSoon)}>
                  <Text style={styles.controlText}>{PLAYER_COPY.captions}</Text>
                </ControlButton>
                <ControlButton
                  label={PLAYER_COPY.qualityLabel}
                  outlined
                  onPress={() => onComingSoon?.(SERIES_COPY.qualitySoon)}>
                  <Text style={styles.controlText}>{PLAYER_COPY.quality}</Text>
                </ControlButton>
                <ControlButton
                  testID="player-fullscreen"
                  label={PLAYER_COPY.fullscreen}
                  outlined
                  onPress={() => {
                    viewRef.current?.enterFullscreen().catch(() => undefined);
                  }}>
                  <FullscreenIcon color={PLAYER_COLORS.text} size={20} />
                </ControlButton>
              </View>
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}

type ControlButtonProps = {
  label: string;
  onPress: () => void;
  outlined?: boolean;
  testID?: string;
  children: React.ReactNode;
};

function ControlButton({ label, onPress, outlined, testID, children }: ControlButtonProps) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      testID={testID}
      onPress={onPress}
      hitSlop={outlined ? undefined : 4}
      style={(state) => [styles.control, outlined ? styles.outlined : null, { opacity: pressableOpacity(state) }]}>
      {children}
    </Pressable>
  );
}

type ScrubBarProps = {
  time: number;
  duration: number;
  onSeek: (seconds: number) => void;
  onStep: (delta: number) => void;
};

/** Scrubbable progress (3.1-H): tap or drag anywhere on the bar; ← / → step 5 s (the player's shortcuts). */
function ScrubBar({ time, duration, onSeek, onStep }: ScrubBarProps) {
  const [width, setWidth] = useState(0);
  const fraction = duration > 0 ? Math.min(1, time / duration) : 0;
  const seekAt = (x: number) => {
    if (duration > 0) onSeek(fractionAt(x, width) * duration);
  };

  return (
    <View
      testID="player-scrubber"
      role="slider"
      aria-label={PLAYER_COPY.progress}
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={PLAYER_COPY.timeLabel(formatTime(time), formatTime(duration))}
      accessible
      focusable
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') onStep(PLAYER_SEEK_SECONDS);
        if (event.nativeEvent.actionName === 'decrement') onStep(-PLAYER_SEEK_SECONDS);
      }}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(event) => seekAt(event.nativeEvent.locationX)}
      onResponderMove={(event) => seekAt(event.nativeEvent.locationX)}
      style={styles.scrubHit}>
      <View pointerEvents="none" style={styles.track}>
        <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: PLAYER_COLORS.stage,
  },
  tapSurface: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.one + Spacing.half,
    paddingBottom: Spacing.one,
    backgroundColor: PLAYER_COLORS.bar,
  },
  scrubHit: {
    height: SERIES_LAYOUT.progressHitHeight,
    justifyContent: 'center',
  },
  track: {
    height: SERIES_LAYOUT.progressHeight,
    borderRadius: SERIES_LAYOUT.progressHeight,
    backgroundColor: PLAYER_COLORS.track,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: PLAYER_COLORS.text,
  },
  controlsRow: {
    flexDirection: 'row',
    // On the narrowest desktop player (768 px windows) the right-hand group drops to its own row.
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.half,
  },
  trailing: {
    flexGrow: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.half,
  },
  control: {
    minWidth: SERIES_LAYOUT.controlButtonMinWidth,
    minHeight: SERIES_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.one,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.two,
  },
  outlined: {
    borderWidth: 1.5,
    borderColor: PLAYER_COLORS.border,
  },
  controlText: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.mono,
    fontSize: SERIES_LAYOUT.smallFontSize,
    fontWeight: '700',
  },
  time: {
    fontSize: SERIES_LAYOUT.smallFontSize - 1,
    fontWeight: '500',
  },
  errorBox: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  errorText: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '600',
    textAlign: 'center',
  },
});
