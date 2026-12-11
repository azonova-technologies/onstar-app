import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { SeriesCard } from '@/components/SeriesCard';
import { HOME_LAYOUT } from '@/constants/home';
import { SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { genreLabel } from '@/features/home/home-feed';
import { useTheme } from '@/hooks/use-theme';
import type { Series, SeriesCardModel } from '@/types/home';

type RelatedSeriesProps = {
  series: readonly Series[];
  /** Phone: "You may also like" rail. Desktop: "More like this", one row (3.1-O). */
  isWide: boolean;
  cardWidth: number;
  /** Phone rail: side padding so the first poster lines up with the page edge. */
  gutter: number;
  onOpenSeries: (seriesId: string) => void;
};

export function relatedCard(series: Series): SeriesCardModel {
  const genre = genreLabel(series.genre);
  return {
    series,
    subtitle: SERIES_COPY.relatedSubtitle(genre, series.releasedEpisodeCount),
    accessibleSubtitle: SERIES_COPY.relatedSpokenSubtitle(genre, series.releasedEpisodeCount),
  };
}

export function RelatedSeries({ series, isWide, cardWidth, gutter, onOpenSeries }: RelatedSeriesProps) {
  const theme = useTheme();
  if (series.length === 0) return null;

  const cards = series.map((item) => (
    <SeriesCard key={item.id} card={relatedCard(item)} width={cardWidth} onPress={onOpenSeries} />
  ));

  return (
    <View testID="related-series" style={styles.section}>
      <Text
        role="heading"
        aria-level={2}
        style={[styles.heading, { color: theme.text, paddingHorizontal: isWide ? 0 : gutter }]}>
        {isWide ? SERIES_COPY.relatedDesktop : SERIES_COPY.relatedPhone}
      </Text>
      {isWide ? (
        <View style={styles.row}>{cards}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.row, { paddingHorizontal: gutter }]}>
          {cards}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two + Spacing.one,
  },
  heading: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.sectionTitleFontSize,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    gap: HOME_LAYOUT.cardGap,
  },
});
