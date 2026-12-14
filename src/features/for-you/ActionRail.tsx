import { Bookmark, Heart, List, Share2, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, type RefObject } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { FOR_YOU_COLORS, FOR_YOU_COPY, FOR_YOU_LAYOUT } from '@/constants/for-you';
import { Colors, Fonts, Glass, Radius } from '@/constants/theme';
import { formatCount } from '@/features/for-you/for-you-feed';
import { useSeriesLike } from '@/features/for-you/use-series-likes';
import { useSeriesSave } from '@/features/for-you/use-series-saves';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { tapHaptic } from '@/lib/haptics';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { Series } from '@/types/home';

type ActionRailProps = {
  series: Series;
  /** `overlay`: on the video (white with a shadow). `page`: beside the desktop player (theme colours). */
  tone: 'overlay' | 'page';
  onEpisodes: () => void;
  onShare: () => void;
  /** The Episodes button, so a sheet it opens can give focus back to it (3.3). */
  episodesRef?: RefObject<View | null>;
};

type RailButtonProps = {
  Icon: LucideIcon;
  /** Fill colour when `pressed` (liked / saved). */
  activeColor?: string;
  caption: string;
  accessibilityLabel: string;
  color: string;
  tone: ActionRailProps['tone'];
  onPress?: () => void;
  pressed?: boolean;
  comingSoon?: boolean;
  testID?: string;
  /** False when `onPress` already gives its own haptic (Save does). */
  haptic?: boolean;
  buttonRef?: RefObject<View | null>;
};

function RailButton({
  Icon,
  activeColor,
  caption,
  accessibilityLabel,
  color,
  tone,
  onPress,
  pressed,
  comingSoon,
  testID,
  haptic = true,
  buttonRef,
}: RailButtonProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const wasPressed = useRef(pressed);
  // Short pop when the state flips (save / like), none with reduced motion.
  useEffect(() => {
    if (wasPressed.current === pressed) return;
    wasPressed.current = pressed;
    if (pressed !== undefined && reduced === false) scale.set(withSequence(withTiming(1.3, { duration: 90 }), withSpring(1, { damping: 8, stiffness: 220 })));
  }, [pressed, reduced, scale]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const iconColor = pressed && activeColor ? activeColor : color;
  return (
    <Pressable
      ref={buttonRef}
      role="button"
      aria-label={accessibilityLabel}
      aria-pressed={pressed}
      aria-disabled={comingSoon || undefined}
      accessibilityState={pressed === undefined ? undefined : { selected: pressed }}
      onPress={comingSoon ? undefined : () => {
        if (pressed !== undefined && haptic) tapHaptic();
        onPress?.();
      }}
      testID={testID}
      style={(state) => [styles.button, { opacity: pressableOpacity(state) }]}>
      <Animated.View style={popStyle}>
        <GlassSurface intensity={Glass.blurSoft} style={styles.disc}>
          <Icon
            size={FOR_YOU_LAYOUT.railIconSize}
            color={iconColor}
            strokeWidth={1.75}
            fill={pressed && activeColor ? activeColor : 'none'}
            aria-hidden
          />
        </GlassSurface>
      </Animated.View>
      <Text
        aria-hidden
        style={[styles.caption, { color }, tone === 'overlay' ? styles.captionShadow : null]}
        numberOfLines={1}>
        {caption}
      </Text>
    </Pressable>
  );
}

/** Wireframe 2.2 right-hand rail: heart + count, Save, Episodes, Share. */
export function ActionRail({ series, tone, onEpisodes, onShare, episodesRef }: ActionRailProps) {
  const theme = useTheme();
  const like = useSeriesLike(series);
  // Shared with the Series page bookmark / My List (3.1-N).
  const save = useSeriesSave(series.id, series.releasedEpisodeCount);
  const color = tone === 'overlay' ? FOR_YOU_COLORS.text : theme.text;
  const count = formatCount(like.count);

  return (
    <View style={styles.rail} testID="action-rail">
      <RailButton
        tone={tone}
        color={color}
        Icon={Heart}
        activeColor={FOR_YOU_COLORS.liked}
        caption={count}
        accessibilityLabel={FOR_YOU_COPY.likeLabel(count)}
        pressed={like.isLiked}
        onPress={like.toggle}
        testID="like-button"
      />
      <RailButton
        tone={tone}
        color={color}
        Icon={Bookmark}
        activeColor={Colors.dark.accentText}
        caption={save.isSaved ? FOR_YOU_COPY.saved : FOR_YOU_COPY.save}
        accessibilityLabel={FOR_YOU_COPY.saveLabel(series.title)}
        pressed={save.isSaved}
        onPress={save.toggle}
        haptic={false}
        testID="save-button"
      />
      <RailButton
        tone={tone}
        color={color}
        Icon={List}
        caption={FOR_YOU_COPY.episodes}
        accessibilityLabel={FOR_YOU_COPY.episodesLabel(series.title)}
        onPress={onEpisodes}
        testID="episodes-button"
        buttonRef={episodesRef}
      />
      <RailButton
        tone={tone}
        color={color}
        Icon={Share2}
        caption={FOR_YOU_COPY.share}
        accessibilityLabel={FOR_YOU_COPY.shareLabel(series.title)}
        onPress={onShare}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    alignItems: 'center',
    gap: FOR_YOU_LAYOUT.railGap,
  },
  button: {
    minWidth: FOR_YOU_LAYOUT.minTouchTarget + 12,
    minHeight: FOR_YOU_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  disc: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.railLabelFontSize,
    fontWeight: '700',
  },
  captionShadow: {
    textShadowColor: FOR_YOU_COLORS.textShadow,
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
});
