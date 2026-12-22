import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { Gauge, Maximize2 } from 'lucide-react-native';

import { PlayPauseGlyph } from '@/components/icons/PlayPauseGlyph';
import { GlassIconButton } from '@/components/ui/GlassIconButton';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { PHONE_PLAYER_COPY, PLAYER_LAYOUT } from '@/constants/player';
import { PLAYER_COLORS, PLAYER_COPY, PLAYER_SEEK_SECONDS, SERIES_LAYOUT, SERIES_TIMING } from '@/constants/series';
import { Fonts, Glass, Radius, Spacing } from '@/constants/theme';
import { useTapGesture } from '@/features/for-you/use-tap-gesture';
import { clampSeek, formatTime, fractionAt, nextSpeed } from '@/features/player/player-controls';
import { usePlayerKeyboard } from '@/features/player/use-player-keyboard';
import { resumePosition } from '@/features/progress/watch-progress-rules';
import { attachHls, browserCapabilities } from '@/lib/hls-attach';
import { webSourceMode } from '@/lib/hls-source';
import { pressableOpacity } from '@/lib/pressable-opacity';
import { videoBaseUrl } from '@/lib/video-source';
import type { PlaybackSpeed, PlayerKeyAction } from '@/types/series';

const IS_WEB = Platform.OS === 'web';

export type SeriesPlayerVariant =
  /** Desktop page 8: play/pause, scrubber, time, speed, CC, Auto, full screen. */
  | 'full'
  /** Phone Player page (3.2): full-screen cover video, centre ▶ while paused, Next line, scrubber, time, speed, CC, Auto. */
  | 'stage'
  /** Play/pause, scrubber and time only. */
  | 'minimal'
  /** Phone cover trailer: muted, looping, no controls, hidden from assistive tech (3.1-K). */
  | 'background';

export type SeriesPlayerProps = {
  /** MP4 URL from `episodeVideoUrl`, or null when there is nothing to play. */
  source: string | null;
  /**
   * Identifies the episode, so a new episode always gets a fresh player even when two episodes
   * share a clip (the reference clips repeat every other episode). Defaults to `source`.
   */
  mediaKey?: string;
  variant: SeriesPlayerVariant;
  /** Start playing as soon as the episode loads (and, in a pager, each time it becomes active). */
  autoPlay: boolean;
  /** Hold playback while another screen covers this one or the app is in the background. */
  suspended?: boolean;
  /** False for a preloaded neighbour in the phone pager: mounted and buffering, but paused (3.2 §1.1). */
  isActive?: boolean;
  /** Resume second (3.2 §1.4). Applied once the length is known, through `resumePosition`. */
  startAt?: number;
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
  /** Playhead for progress saving (every `timeUpdate`), only after the resume seek has happened. */
  onProgress?: (seconds: number, duration: number) => void;
  /** Whether this player is meant to be playing now (play intent, not suspended, active, not failed). */
  onPlayingChange?: (isPlaying: boolean) => void;
  /** A seek finished (drag released, tap on the bar, ← / →, slider action). */
  onSeeked?: () => void;
  /** Controlled speed, so it carries across the pager's episodes (3.2). Uncontrolled when missing. */
  speed?: PlaybackSpeed;
  onSpeedChange?: (speed: PlaybackSpeed) => void;
  /** Double tap on the video (3.2-A: like). With it, a single tap waits 250 ms before pausing. */
  onDoubleTap?: () => void;
  /** Stage: drawn over the video, above the bottom bar (the action rail). */
  overlay?: ReactNode;
  /** Stage on iOS / Android: screen-reader actions Next / Previous episode on the video (3.2 §2). */
  episodeActions?: { onNext: () => void; onPrevious: () => void };
  /** Web keyboard shortcuts (3.1-I). ↑ / ↓ call these. */
  keyboard?: { enabled: boolean; onPreviousEpisode: () => void; onNextEpisode: () => void };
  /**
   * Drawn over the whole player in place of its controls: Up next / "You finished it" over the
   * finished episode's last frame (3.5). While it shows, Space calls `onReplay` and ← / → do nothing.
   */
  cover?: ReactNode;
  onReplay?: () => void;
  /**
   * Bump `id` to start playing: the next episode after Up next on desktop (a new episode keeps
   * the request), or Watch again with `fromStart` (seeks the finished episode back to 0) (3.5).
   */
  playRequest?: { id: number; fromStart: boolean };
  /** The bar's play / pause button, for focus after Up next closes (desktop, 3.5-H). */
  playButtonRef?: RefObject<View | null>;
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
 * rejects a promise we can catch (expo-video's own `play()` leaves it unhandled, 3.1-AE).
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
 * One shared expo-video player for the Series page (desktop inline, phone cover) and the phone
 * Player pager (3.1-G, 3.2). Speed and play intent survive episode changes.
 */
export function SeriesPlayer(props: SeriesPlayerProps) {
  const { source, autoPlay, isActive = true, mediaKey } = props;
  const [attempt, setAttempt] = useState(0);
  const [wantsPlay, setWantsPlay] = useState(autoPlay);
  const [ownSpeed, setOwnSpeed] = useState<PlaybackSpeed>(1);
  const [wasActive, setWasActive] = useState(isActive);
  const [seenRequest, setSeenRequest] = useState(props.playRequest?.id);
  const speed = props.speed ?? ownSpeed;

  // Up next asked to play (3.5): the next episode, or the finished one again.
  if (props.playRequest?.id !== seenRequest) {
    setSeenRequest(props.playRequest?.id);
    if (props.playRequest) setWantsPlay(true);
  }

  // A pager page that becomes active starts over with the caller's autoplay choice (3.2 §1.1).
  if (isActive !== wasActive) {
    setWasActive(isActive);
    if (isActive) setWantsPlay(autoPlay);
  }

  return (
    <PlayerSurface
      // A new episode (or a retry) gets a fresh player, so its time and errors start clean.
      key={`${mediaKey ?? source ?? 'none'}#${attempt}`}
      {...props}
      isActive={isActive}
      wantsPlay={wantsPlay}
      setWantsPlay={setWantsPlay}
      speed={speed}
      setSpeed={(next) => {
        setOwnSpeed(next);
        props.onSpeedChange?.(next);
      }}
      onRetry={() => {
        setWantsPlay(true);
        setAttempt((value) => value + 1);
      }}
    />
  );
}

type PlayerSurfaceProps = SeriesPlayerProps & {
  isActive: boolean;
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
  onProgress,
  onPlayingChange,
  onSeeked,
  onDoubleTap,
  overlay,
  episodeActions,
  keyboard,
  cover,
  onReplay,
  playRequest,
  playButtonRef,
  testID,
  suspended = false,
  isActive,
  startAt = 0,
  wantsPlay,
  setWantsPlay,
  speed,
  setSpeed,
  onRetry,
}: PlayerSurfaceProps) {
  const isBackground = variant === 'background';
  const isStage = variant === 'stage';
  const viewRef = useRef<VideoViewHandle | null>(null);
  const regionRef = useRef<View | null>(null);
  // Web without native HLS: expo-video's web player only sets `<video src>`, so hls.js plays the playlist.
  const [sourceMode] = useState(() => (IS_WEB ? webSourceMode(source, browserCapabilities()) : 'direct'));
  const usesHlsJs = sourceMode === 'hls-js';
  const [failed, setFailed] = useState(source === null || sourceMode === 'unsupported');
  const [hlsReady, setHlsReady] = useState(false);
  const [position, setPosition] = useState({ time: 0, duration: 0 });
  // Progress isn't reported until the resume seek is done, so a save can't write 0 over 0:42.
  const started = useRef(startAt <= 0);
  const callbacks = useRef({ onProgress, onPlayingChange, onError });

  useEffect(() => {
    callbacks.current = { onProgress, onPlayingChange, onError };
  });

  const player = useVideoPlayer(usesHlsJs ? null : source, (created) => {
    created.loop = isBackground;
    created.muted = isBackground;
    created.playbackRate = speed;
    created.timeUpdateEventInterval = SERIES_TIMING.progressIntervalSeconds;
    // iOS / Android: set before playback, this is where playback begins. Web seeks on ready.
    if (startAt > 0) created.currentTime = startAt;
  });

  // hls.js attaches to the `<video>` after it mounts; playing before then would look like a blocked autoplay.
  useEffect(() => {
    const element = viewRef.current?.nativeRef?.current;
    if (!usesHlsJs || !source || !element) return;
    const attachment = attachHls(element, source, () => {
      setFailed(true);
      callbacks.current.onError?.();
    });
    void attachment.ready.then((attached) => {
      if (attached) setHlsReady(true);
    });
    return () => {
      attachment.destroy();
      setHlsReady(false);
    };
  }, [usesHlsJs, source]);

  const isPlayingNow = wantsPlay && !suspended && isActive && !failed && (!usesHlsJs || hlsReady);

  useEffect(() => {
    if (failed) return;
    if (isPlayingNow) startPlayback(player, viewRef.current, () => setWantsPlay(false));
    else player.pause();
  }, [player, isPlayingNow, failed, setWantsPlay]);

  useEffect(() => {
    callbacks.current.onPlayingChange?.(isPlayingNow);
  }, [isPlayingNow]);

  // A pager page that becomes active again starts from its start point (3.2 §1.1).
  const activeBefore = useRef(isActive);
  useEffect(() => {
    if (isActive && !activeBefore.current) {
      const target = resumePosition(startAt, player.duration);
      setTime(player, target);
      setPosition((previous) => ({ ...previous, time: target }));
    }
    activeBefore.current = isActive;
  }, [isActive, player, startAt]);

  useEffect(() => {
    setRate(player, speed);
  }, [player, speed]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    setPosition({ time: currentTime, duration: player.duration });
    if (started.current && isActive) callbacks.current.onProgress?.(currentTime, player.duration);
  });
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay') {
      setPosition((previous) => ({ ...previous, duration: player.duration }));
      if (!started.current) {
        started.current = true;
        const target = resumePosition(startAt, player.duration);
        setTime(player, target);
        setPosition({ time: target, duration: player.duration });
      }
    }
    if (status === 'error') {
      setFailed(true);
      onError?.();
    }
  });
  useEventListener(player, 'playToEnd', () => {
    if (isBackground) return;
    setPosition((previous) => ({ ...previous, time: previous.duration }));
    callbacks.current.onProgress?.(player.duration, player.duration);
    setWantsPlay(onEnded?.() ?? false);
  });

  const reportedMissing = useRef(false);
  useEffect(() => {
    if ((source === null || sourceMode === 'unsupported') && !reportedMissing.current) {
      reportedMissing.current = true;
      onError?.();
    }
  }, [source, sourceMode, onError]);

  const seekTo = (seconds: number) => {
    setTime(player, seconds);
    setPosition((previous) => ({ ...previous, time: seconds }));
    started.current = true;
    callbacks.current.onProgress?.(seconds, player.duration);
  };
  const seekBy = (delta: number) => {
    seekTo(clampSeek(player.currentTime, delta, player.duration));
    onSeeked?.();
  };
  // Watch again (3.5): the same player starts over from 0. A new player (the next episode) skips this.
  const requestBefore = useRef(playRequest?.id);
  useEffect(() => {
    if (playRequest?.id === requestBefore.current) return;
    requestBefore.current = playRequest?.id;
    // The bar is hidden under the cover until now; the next `timeUpdate` redraws its position.
    if (playRequest?.fromStart) {
      setTime(player, 0);
      started.current = true;
    }
  }, [playRequest, player]);

  const togglePlay = () => (cover ? onReplay?.() : setWantsPlay(!wantsPlay));
  const onTap = useTapGesture({ onSingleTap: togglePlay, onDoubleTap: () => onDoubleTap?.() });

  usePlayerKeyboard((keyboard?.enabled ?? false) && isActive, regionRef, (action: PlayerKeyAction) => {
    if (action === 'togglePlay') togglePlay();
    if (action === 'seekBack' && !cover) seekBy(-PLAYER_SEEK_SECONDS);
    if (action === 'seekForward' && !cover) seekBy(PLAYER_SEEK_SECONDS);
    if (action === 'previousEpisode') keyboard?.onPreviousEpisode();
    if (action === 'nextEpisode') keyboard?.onNextEpisode();
  });

  // The video sits in its own clipping box. On web a `cover` <video> keeps its natural width
  // (720 px for a 720p clip), which made the stage scrollable: focusing a rail button then
  // scrolled the whole stage sideways (found in the 3.2 browser check).
  const video = source ? (
    <View pointerEvents="none" style={styles.videoClip}>
      <VideoView
        ref={viewRef as never}
        player={player}
        nativeControls={false}
        contentFit={isBackground || isStage ? 'cover' : 'contain'}
        allowsPictureInPicture={false}
        surfaceType="textureView"
        style={styles.videoFill}
      />
    </View>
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
  const playLabel = wantsPlay ? PLAYER_COPY.pause : PLAYER_COPY.play;

  const onStageAction = ({ nativeEvent }: AccessibilityActionEvent) => {
    switch (nativeEvent.actionName) {
      case 'activate':
      case 'magicTap':
        togglePlay();
        break;
      case 'nextEpisode':
        episodeActions?.onNext();
        break;
      case 'previousEpisode':
        episodeActions?.onPrevious();
        break;
    }
  };

  // iOS / Android stage: the video is one screen-reader element with play / pause, magic tap and
  // Next / Previous episode, so swiping always has an alternative (3.2 §2).
  const nativeStageA11y = {
    accessible: true,
    role: 'button' as const,
    accessibilityLabel: label,
    accessibilityHint: wantsPlay ? PLAYER_COPY.playing : PLAYER_COPY.paused,
    accessibilityActions: [
      { name: 'activate', label: playLabel },
      { name: 'magicTap' },
      ...(episodeActions
        ? [
            { name: 'nextEpisode', label: PHONE_PLAYER_COPY.nextAction },
            { name: 'previousEpisode', label: PHONE_PLAYER_COPY.previousAction },
          ]
        : []),
    ],
    onAccessibilityAction: onStageAction,
  };

  return (
    <View ref={regionRef} testID={testID} role="group" aria-label={label} style={styles.stage}>
      {failed ? null : video}
      {failed ? null : (
        <Pressable
          testID="player-tap-surface"
          onPress={onDoubleTap ? onTap : togglePlay}
          {...(IS_WEB
            ? // Mouse / touch only on web: keyboard users have the Play button and Space.
              { focusable: false, tabIndex: -1 as const, 'aria-hidden': true }
            : isStage
              ? nativeStageA11y
              : { accessible: false, importantForAccessibility: 'no' as const })}
          style={styles.tapSurface}
        />
      )}

      {cover && !failed ? (
        <View testID="player-cover" style={styles.cover}>
          {cover}
        </View>
      ) : null}

      {isStage && !failed && !wantsPlay && !cover ? (
        <View pointerEvents="box-none" style={styles.centre}>
          <GlassIconButton testID="player-centre-play" label={playLabel} onPress={togglePlay} size={72}>
            <PlayPauseGlyph color={PLAYER_COLORS.text} size={32} kind="play" />
          </GlassIconButton>
        </View>
      ) : null}

      {failed ? (
        <View style={styles.errorBox}>
          <Text role="alert" style={styles.errorText}>
            {PLAYER_COPY.cantPlay}
          </Text>
          {__DEV__ ? <Text style={styles.errorHint}>{PLAYER_COPY.cantPlayDevHint(videoBaseUrl())}</Text> : null}
          <ControlButton label={PLAYER_COPY.retry} onPress={onRetry} outlined>
            <Text style={styles.controlText}>{PLAYER_COPY.retry}</Text>
          </ControlButton>
        </View>
      ) : (isStage && !isActive) || cover ? null : (
        // A preloaded neighbour in the pager has no controls: nothing off screen is a Tab stop.
        <View style={styles.bar} pointerEvents="box-none">
          {isStage && overlay ? (
            <View pointerEvents="box-none" style={styles.overlay}>
              {overlay}
            </View>
          ) : null}
          <ScrubBar
            time={position.time}
            duration={position.duration}
            onSeek={seekTo}
            onStep={seekBy}
            onSeekEnd={() => onSeeked?.()}
          />
          {isStage ? null : (
          <View style={styles.controlsRow}>
            <ControlButton testID="player-play-pause" label={playLabel} onPress={togglePlay} buttonRef={playButtonRef}>
              <PlayPauseGlyph color={PLAYER_COLORS.text} size={20} kind={wantsPlay ? 'pause' : 'play'} />
            </ControlButton>
            <Text
              testID="player-time"
              aria-label={PLAYER_COPY.timeLabel(elapsed, total)}
              style={[styles.controlText, styles.time]}>
              {PLAYER_COPY.time(elapsed, total)}
            </Text>
            {variant === 'full' || isStage ? (
              <View style={styles.trailing}>
                <ControlButton
                  testID="player-speed"
                  label={PLAYER_COPY.speedLabel(speed)}
                  glass
                  onPress={() => setSpeed(nextSpeed(speed))}>
                  <Gauge size={16} color={PLAYER_COLORS.text} strokeWidth={1.75} aria-hidden />
                  <Text style={styles.controlText}>{PLAYER_COPY.speed(speed)}</Text>
                </ControlButton>
                {isStage ? null : (
                  <ControlButton
                    testID="player-fullscreen"
                    label={PLAYER_COPY.fullscreen}
                    glass
                    onPress={() => {
                      viewRef.current?.enterFullscreen().catch(() => undefined);
                    }}>
                    <Maximize2 size={18} color={PLAYER_COLORS.text} strokeWidth={1.75} aria-hidden />
                  </ControlButton>
                )}
              </View>
            ) : null}
          </View>
          )}
        </View>
      )}
    </View>
  );
}

type ControlButtonProps = {
  label: string;
  onPress: () => void;
  /** @deprecated Prefer `glass` — stroked outlines removed for Apple glass chrome. */
  outlined?: boolean;
  glass?: boolean;
  testID?: string;
  buttonRef?: RefObject<View | null>;
  children: React.ReactNode;
};

function ControlButton({ label, onPress, outlined, glass, testID, buttonRef, children }: ControlButtonProps) {
  const frosted = glass || outlined;
  return (
    <Pressable
      ref={buttonRef}
      role="button"
      aria-label={label}
      testID={testID}
      onPress={onPress}
      hitSlop={frosted ? undefined : 4}
      style={(state) => [{ opacity: pressableOpacity(state) }]}>
      {frosted ? (
        <GlassSurface intensity={Glass.blurSoft} style={[styles.control, styles.glassControl]}>
          {children}
        </GlassSurface>
      ) : (
        <View style={styles.control}>{children}</View>
      )}
    </Pressable>
  );
}

type ScrubBarProps = {
  time: number;
  duration: number;
  onSeek: (seconds: number) => void;
  onStep: (delta: number) => void;
  onSeekEnd: () => void;
};

/**
 * Scrubbable progress (3.1-H): tap or drag anywhere on the bar; ← / → step 5 s (the player's
 * shortcuts). It keeps the touch once it has it, so the phone pager can't turn a drag into a swipe.
 */
function ScrubBar({ time, duration, onSeek, onStep, onSeekEnd }: ScrubBarProps) {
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
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => seekAt(event.nativeEvent.locationX)}
      onResponderMove={(event) => seekAt(event.nativeEvent.locationX)}
      onResponderRelease={onSeekEnd}
      style={[styles.scrubHit, IS_WEB ? styles.noTouchScroll : null]}>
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
  cover: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
  },
  videoClip: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    overflow: 'hidden',
  },
  // A web <video> is a replaced element: offsets alone don't stretch it, so give it the box's size.
  videoFill: {
    position: 'absolute', top: 0, left: 0,
    width: '100%',
    height: '100%',
  },
  centre: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centreCircle: {
    width: PLAYER_LAYOUT.centrePlaySize,
    height: PLAYER_LAYOUT.centrePlaySize,
    borderRadius: PLAYER_LAYOUT.centrePlaySize / 2,
    backgroundColor: PLAYER_COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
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
  overlay: {
    position: 'absolute',
    right: PLAYER_LAYOUT.railRight,
    bottom: '100%',
    marginBottom: PLAYER_LAYOUT.railBottom,
  },
  scrubHit: {
    height: SERIES_LAYOUT.progressHitHeight,
    justifyContent: 'center',
  },
  // Web touch: a drag on the bar scrubs instead of scrolling the pager.
  noTouchScroll: {
    touchAction: 'none',
  } as object,
  track: {
    height: SERIES_LAYOUT.progressHeight,
    borderRadius: SERIES_LAYOUT.progressHeight,
    backgroundColor: PLAYER_COLORS.track,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: PLAYER_COLORS.progress,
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
    paddingHorizontal: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    borderRadius: Radius.pill,
  },
  glassControl: {
    borderRadius: Radius.pill,
  },
  controlText: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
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
  errorHint: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize - 2,
    opacity: 0.8,
    textAlign: 'center',
  },
});
