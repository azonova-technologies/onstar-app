import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SeriesPoster } from '@/components/SeriesPoster';
import { PosterHover } from '@/components/ui/PosterHover';
import { RankBadge } from '@/components/ui/RankBadge';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { cardTransform, HOVER_TRANSITION, useMouseHover } from '@/hooks/use-mouse-hover';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { SeriesCardModel } from '@/types/home';
import type { PressableInteractionState } from '@/types/onboarding';

type SeriesCardProps = {
  card: SeriesCardModel;
  width: number;
  onPress: (seriesId: string) => void;
};

/** 9:16 poster card used by every rail (and later Search / Genre / My List). */
export function SeriesCard({ card, width, onPress }: SeriesCardProps) {
  const theme = useTheme();
  const { series, subtitle, accessibleSubtitle, rank, progress } = card;
  const posterHeight = width / HOME_LAYOUT.posterAspectRatio;
  const { hovered, moving, canMove, hoverProps } = useMouseHover();

  const accessibleName = [series.title, rank === undefined ? null : HOME_COPY.rankLabel(rank), accessibleSubtitle ?? subtitle]
    .filter((part) => part !== null)
    .join(', ');

  return (
    <Pressable
      role="link"
      aria-label={accessibleName}
      onPress={() => onPress(series.id)}
      {...hoverProps}
      style={(state: PressableInteractionState) => [styles.card, HOVER_TRANSITION, cardTransform(state.pressed, canMove, moving), { width, opacity: pressableOpacity(state) }]}>
      <View>
        <SeriesPoster posterUrl={series.posterUrl} width={width} height={posterHeight} />
        {rank === undefined ? null : <RankBadge rank={rank} />}
        <PosterHover hovered={hovered} radius={HOME_LAYOUT.posterRadius} />
      </View>
      {progress === undefined ? null : (
        <View aria-hidden style={[styles.progressTrack, { backgroundColor: theme.backgroundSelected }]}>
          <View
            testID="series-card-progress"
            style={[styles.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: theme.text }]}
          />
        </View>
      )}
      <Text aria-hidden numberOfLines={1} style={[styles.title, { color: theme.text }]}>
        {series.title}
      </Text>
      <Text aria-hidden numberOfLines={1} style={[styles.subtitle, { color: theme.textSecondary }]}>
        {subtitle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.one,
  },
  progressTrack: {
    height: HOME_LAYOUT.progressHeight,
    borderRadius: HOME_LAYOUT.progressHeight,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.cardTitleFontSize,
    fontWeight: '700',
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.smallFontSize,
  },
});
