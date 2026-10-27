import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SeriesPoster } from '@/components/SeriesPoster';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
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

  const accessibleName = [series.title, rank === undefined ? null : HOME_COPY.rankLabel(rank), accessibleSubtitle ?? subtitle]
    .filter((part) => part !== null)
    .join(', ');

  return (
    <Pressable
      role="link"
      aria-label={accessibleName}
      onPress={() => onPress(series.id)}
      style={(state: PressableInteractionState) => [styles.card, { width, opacity: pressableOpacity(state) }]}>
      <View>
        <SeriesPoster posterUrl={series.posterUrl} width={width} height={posterHeight} />
        {rank === undefined ? null : (
          <Text
            aria-hidden
            style={[styles.rank, { color: theme.text, textShadowColor: theme.background }]}>
            {rank}
          </Text>
        )}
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
  rank: {
    position: 'absolute',
    left: Spacing.two,
    bottom: -Spacing.one,
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.rankFontSize,
    fontWeight: '900',
    textShadowRadius: 4,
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
