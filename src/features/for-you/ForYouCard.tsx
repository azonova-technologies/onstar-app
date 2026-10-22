import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
} from 'react-native';

import { HeartIcon } from '@/components/icons/HeartIcon';
import { PlayPauseGlyph } from '@/components/icons/PlayPauseGlyph';
import { SpeakerIcon } from '@/components/icons/SpeakerIcon';
import { FOR_YOU_COLORS, FOR_YOU_COPY, FOR_YOU_LAYOUT, FOR_YOU_TIMING } from '@/constants/for-you';
import { Fonts, Spacing } from '@/constants/theme';
import { ActionRail } from '@/features/for-you/ActionRail';
import { CardOverlay } from '@/features/for-you/CardOverlay';
import { FeedProgressBar } from '@/features/for-you/FeedProgressBar';
import { FeedVideo } from '@/features/for-you/FeedVideo';
import { Scrim } from '@/features/for-you/Scrim';
import { forYouCardLabel } from '@/features/for-you/for-you-feed';
import { useTapGesture } from '@/features/for-you/use-tap-gesture';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { ForYouItem } from '@/types/for-you';

export type ForYouCardProps = {
  item: ForYouItem;
  width: number;
  height: number;
  /** `phone`: rail on the video. `wide`: the desktop stage draws the rail beside the player. */
  variant: 'phone' | 'wide';
  isActive: boolean;
  /** Inside the preload window: mount a player (otherwise poster only). */
  hasPlayer: boolean;
  shouldPlay: boolean;
  /** The active card's wanted state, for the Play / Pause label and the paused icon. */
  wantsPlay: boolean;
  muted: boolean;
  reducedMotion: boolean | null;
  showUnmuteHint: boolean;
  /** Room for the status bar / notch above the top controls (phone). */
  topInset: number;
  progress: number;
  onTogglePlay: () => void;
  onDoubleTapLike: () => void;
  onToggleMute: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onProgress: (fraction: number) => void;
  onPlayingChange: (isPlaying: boolean) => void;
  onAutoplayBlocked: () => void;
  onShare: () => void;
  onEpisodes: () => void;
  onWatch: () => void;
};

const noop = () => {};
const IS_WEB = Platform.OS === 'web';

/** One series in the feed (wireframe 2.2): EP 1 video, title block, action rail, progress. */
export function ForYouCard(props: ForYouCardProps) {
  const { item, width, height, variant, isActive, hasPlayer, wantsPlay, muted, reducedMotion } = props;
  const [isFrameReady, setIsFrameReady] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [playerMounted, setPlayerMounted] = useState(hasPlayer);
  const [flash, setFlash] = useState(false);
  const [burst] = useState(() => new Animated.Value(0));
  const [isBursting, setIsBursting] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A released player shows the poster again until a new player draws its first frame.
  if (hasPlayer !== playerMounted) {
    setPlayerMounted(hasPlayer);
    setIsFrameReady(false);
    setHasFailed(false);
  }

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  const togglePlay = () => {
    // Paused shows a steady play icon; resuming flashes it briefly.
    if (!wantsPlay) {
      setFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(false), FOR_YOU_TIMING.indicatorMs);
    }
    props.onTogglePlay();
  };

  const likeWithBurst = () => {
    props.onDoubleTapLike();
    if (reducedMotion !== false) return;
    setIsBursting(true);
    burst.setValue(0);
    Animated.sequence([
      Animated.timing(burst, { toValue: 1, duration: FOR_YOU_TIMING.heartBurstMs * 0.3, useNativeDriver: !IS_WEB }),
      Animated.timing(burst, {
        toValue: 0,
        delay: FOR_YOU_TIMING.heartBurstMs * 0.3,
        duration: FOR_YOU_TIMING.heartBurstMs * 0.4,
        useNativeDriver: !IS_WEB,
      }),
    ]).start(() => setIsBursting(false));
  };

  const onPress = useTapGesture({ onSingleTap: togglePlay, onDoubleTap: likeWithBurst });

  const onAccessibilityAction = ({ nativeEvent }: AccessibilityActionEvent) => {
    switch (nativeEvent.actionName) {
      case 'activate':
      case 'magicTap':
      case 'togglePlay':
        togglePlay();
        break;
      case 'next':
        props.onNext();
        break;
      case 'previous':
        props.onPrevious();
        break;
      case 'like':
        props.onDoubleTapLike();
        break;
    }
  };

  const label = forYouCardLabel(item);
  const showPausedIcon = isActive && !wantsPlay && !hasFailed;
  const isPhone = variant === 'phone';

  return (
    <View
      style={[styles.card, { width, height }]}
      testID={`for-you-card-${item.series.id}`}
      // Web: name the card as a group; the buttons inside stay reachable with Tab.
      {...(IS_WEB ? { role: 'group' as const, 'aria-label': label } : null)}>
      {!isFrameReady || !hasPlayer ? (
        item.episode.posterUrl ? (
          <Image aria-hidden source={item.episode.posterUrl} contentFit="cover" style={StyleSheet.absoluteFill} />
        ) : (
          <View aria-hidden testID="for-you-poster" style={[StyleSheet.absoluteFill, styles.tile]} />
        )
      ) : null}

      {hasPlayer && !hasFailed ? (
        <FeedVideo
          source={item.episode.source}
          isActive={isActive}
          shouldPlay={props.shouldPlay}
          muted={muted}
          onFirstFrame={() => setIsFrameReady(true)}
          onProgress={isActive ? props.onProgress : noop}
          onPlayingChange={isActive ? props.onPlayingChange : noop}
          onAutoplayBlocked={isActive ? props.onAutoplayBlocked : noop}
          onError={() => setHasFailed(true)}
        />
      ) : null}

      {/* Tap = pause / play, double tap = like. On iOS / Android this is the card's screen-reader element. */}
      <Pressable
        testID="for-you-tap-surface"
        onPress={onPress}
        style={StyleSheet.absoluteFill}
        {...(IS_WEB
          ? // Mouse / touch only on web: keyboard and screen-reader users have the visible buttons.
            { focusable: false, tabIndex: -1 as const, 'aria-hidden': true }
          : {
              accessible: true,
              accessibilityLabel: label,
              accessibilityHint: wantsPlay ? FOR_YOU_COPY.playing : FOR_YOU_COPY.paused,
              accessibilityActions: [
                { name: 'activate', label: wantsPlay ? FOR_YOU_COPY.pause : FOR_YOU_COPY.play },
                { name: 'magicTap' },
                { name: 'next', label: FOR_YOU_COPY.next },
                { name: 'previous', label: FOR_YOU_COPY.previous },
                { name: 'like', label: FOR_YOU_COPY.like },
              ],
              onAccessibilityAction,
            })}
      />

      <Scrim colors={FOR_YOU_COLORS.topScrim} style={{ ...styles.topScrim, height: props.topInset + 96 }} />
      <Scrim colors={FOR_YOU_COLORS.bottomScrim} style={styles.bottomScrim} />

      {hasFailed ? (
        <View style={styles.center}>
          <Text style={styles.failText}>{FOR_YOU_COPY.cantPlay}</Text>
        </View>
      ) : null}

      {showPausedIcon || flash ? (
        <View aria-hidden testID={showPausedIcon ? 'paused-indicator' : 'play-flash'} style={styles.center}>
          <View style={styles.indicator}>
            <PlayPauseGlyph kind="play" color={FOR_YOU_COLORS.text} size={FOR_YOU_LAYOUT.indicatorSize * 0.5} />
          </View>
        </View>
      ) : null}

      {isBursting ? (
        <View aria-hidden testID="heart-burst" style={styles.center}>
          <Animated.View style={{ opacity: burst, transform: [{ scale: Animated.add(0.6, Animated.multiply(burst, 0.6)) }] }}>
            <HeartIcon color={FOR_YOU_COLORS.liked} size={FOR_YOU_LAYOUT.heartBurstSize} />
          </Animated.View>
        </View>
      ) : null}

      {/* Top-right: play / pause and sound — always reachable (WCAG 2.2.2). */}
      {isActive ? (
        <View style={[styles.controls, { top: props.topInset + Spacing.two }]}>
          <ControlButton
            label={wantsPlay ? FOR_YOU_COPY.pause : FOR_YOU_COPY.play}
            onPress={togglePlay}
            testID="play-pause-button">
            <PlayPauseGlyph kind={wantsPlay ? 'pause' : 'play'} color={FOR_YOU_COLORS.text} size={20} />
          </ControlButton>
          <ControlButton
            label={muted ? FOR_YOU_COPY.unmute : FOR_YOU_COPY.mute}
            onPress={props.onToggleMute}
            testID="mute-button">
            <SpeakerIcon muted={muted} color={FOR_YOU_COLORS.text} size={22} />
          </ControlButton>
        </View>
      ) : null}

      {isActive && props.showUnmuteHint ? (
        <View style={[styles.unmuteRow, { top: props.topInset + Spacing.two + FOR_YOU_LAYOUT.minTouchTarget + Spacing.two }]}>
          <Pressable
            role="button"
            onPress={props.onToggleMute}
            testID="unmute-hint"
            style={(state) => [styles.unmutePill, { opacity: pressableOpacity(state) }]}>
            <SpeakerIcon muted color={FOR_YOU_COLORS.text} size={18} />
            <Text style={styles.unmuteLabel}>{FOR_YOU_COPY.tapToUnmute}</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.bottom}>
        <View style={styles.bottomRow}>
          <View style={[styles.overlay, isPhone ? { paddingRight: FOR_YOU_LAYOUT.overlayRightInset - FOR_YOU_LAYOUT.overlayGutter } : null]}>
            <CardOverlay item={item} isWide={!isPhone} onWatch={props.onWatch} />
          </View>
          {isPhone ? (
            <View style={styles.rail}>
              <ActionRail series={item.series} tone="overlay" onEpisodes={props.onEpisodes} onShare={props.onShare} />
            </View>
          ) : null}
        </View>
        {isActive ? <FeedProgressBar progress={props.progress} /> : <View style={styles.progressSpacer} />}
      </View>
    </View>
  );
}

type ControlButtonProps = {
  label: string;
  onPress: () => void;
  testID: string;
  children: ReactNode;
};

function ControlButton({ label, onPress, testID, children }: ControlButtonProps) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      testID={testID}
      style={(state) => [styles.control, { opacity: pressableOpacity(state) }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    backgroundColor: FOR_YOU_COLORS.stage,
  },
  tile: {
    backgroundColor: FOR_YOU_COLORS.tile,
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  bottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  indicator: {
    width: FOR_YOU_LAYOUT.indicatorSize,
    height: FOR_YOU_LAYOUT.indicatorSize,
    borderRadius: FOR_YOU_LAYOUT.indicatorSize / 2,
    backgroundColor: FOR_YOU_COLORS.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  failText: {
    color: FOR_YOU_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.hookFontSize,
    padding: Spacing.three,
    textAlign: 'center',
  },
  controls: {
    position: 'absolute',
    right: Spacing.two,
    flexDirection: 'row',
    gap: Spacing.one,
  },
  control: {
    width: FOR_YOU_LAYOUT.minTouchTarget,
    height: FOR_YOU_LAYOUT.minTouchTarget,
    borderRadius: FOR_YOU_LAYOUT.minTouchTarget / 2,
    backgroundColor: FOR_YOU_COLORS.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unmuteRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  unmutePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: FOR_YOU_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
    backgroundColor: FOR_YOU_COLORS.chip,
  },
  unmuteLabel: {
    color: FOR_YOU_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.metaFontSize,
    fontWeight: '700',
  },
  bottom: {
    position: 'absolute',
    left: FOR_YOU_LAYOUT.overlayGutter,
    right: FOR_YOU_LAYOUT.overlayGutter,
    bottom: Spacing.three,
    gap: Spacing.three,
    pointerEvents: 'box-none',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    pointerEvents: 'box-none',
  },
  overlay: {
    flex: 1,
    pointerEvents: 'box-none',
  },
  rail: {
    marginRight: -Spacing.two,
    pointerEvents: 'box-none',
  },
  progressSpacer: {
    height: FOR_YOU_LAYOUT.progressHeight,
  },
});
