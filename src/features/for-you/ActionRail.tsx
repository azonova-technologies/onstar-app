import type { ReactNode, RefObject } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BookmarkIcon } from '@/components/icons/BookmarkIcon';
import { HeartIcon } from '@/components/icons/HeartIcon';
import { ListIcon } from '@/components/icons/ListIcon';
import { ShareIcon } from '@/components/icons/ShareIcon';
import { FOR_YOU_COLORS, FOR_YOU_COPY, FOR_YOU_LAYOUT } from '@/constants/for-you';
import { Fonts } from '@/constants/theme';
import { formatCount } from '@/features/for-you/for-you-feed';
import { useSeriesLike } from '@/features/for-you/use-series-likes';
import { useSeriesSave } from '@/features/for-you/use-series-saves';
import { useTheme } from '@/hooks/use-theme';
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
  icon: (color: string) => ReactNode;
  caption: string;
  accessibilityLabel: string;
  color: string;
  tone: ActionRailProps['tone'];
  onPress?: () => void;
  pressed?: boolean;
  comingSoon?: boolean;
  testID?: string;
  buttonRef?: RefObject<View | null>;
};

function RailButton({
  icon,
  caption,
  accessibilityLabel,
  color,
  tone,
  onPress,
  pressed,
  comingSoon,
  testID,
  buttonRef,
}: RailButtonProps) {
  return (
    <Pressable
      ref={buttonRef}
      role="button"
      aria-label={accessibilityLabel}
      aria-pressed={pressed}
      aria-disabled={comingSoon || undefined}
      accessibilityState={pressed === undefined ? undefined : { selected: pressed }}
      onPress={comingSoon ? undefined : onPress}
      testID={testID}
      style={(state) => [styles.button, { opacity: pressableOpacity(state) }]}>
      {icon(color)}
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
        icon={(iconColor) => (
          <HeartIcon color={like.isLiked ? FOR_YOU_COLORS.liked : iconColor} size={FOR_YOU_LAYOUT.railIconSize} />
        )}
        caption={count}
        accessibilityLabel={FOR_YOU_COPY.likeLabel(count)}
        pressed={like.isLiked}
        onPress={like.toggle}
        testID="like-button"
      />
      <RailButton
        tone={tone}
        color={color}
        icon={(iconColor) => <BookmarkIcon color={iconColor} size={FOR_YOU_LAYOUT.railIconSize} />}
        caption={save.isSaved ? FOR_YOU_COPY.saved : FOR_YOU_COPY.save}
        accessibilityLabel={FOR_YOU_COPY.saveLabel(series.title)}
        pressed={save.isSaved}
        onPress={save.toggle}
        testID="save-button"
      />
      <RailButton
        tone={tone}
        color={color}
        icon={(iconColor) => <ListIcon color={iconColor} size={FOR_YOU_LAYOUT.railIconSize} />}
        caption={FOR_YOU_COPY.episodes}
        accessibilityLabel={FOR_YOU_COPY.episodesLabel(series.title)}
        onPress={onEpisodes}
        testID="episodes-button"
        buttonRef={episodesRef}
      />
      <RailButton
        tone={tone}
        color={color}
        icon={(iconColor) => <ShareIcon color={iconColor} size={FOR_YOU_LAYOUT.railIconSize} />}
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
    gap: 2,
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
