import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SeriesCard } from '@/components/SeriesCard';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { HomeRail } from '@/types/home';
import type { PressableInteractionState } from '@/types/onboarding';

type SeriesRailProps = {
  rail: HomeRail;
  cardWidth: number;
  /** Side padding, so the first card lines up with the page edge. */
  gutter: number;
  isWide: boolean;
  onOpenSeries: (seriesId: string) => void;
  onSeeAll: (rail: HomeRail) => void;
};

/** Level-2 title + "See all", then a horizontal row of cards. */
export function SeriesRail({ rail, cardWidth, gutter, isWide, onOpenSeries, onSeeAll }: SeriesRailProps) {
  const theme = useTheme();
  const isEmpty = rail.cards.length === 0;

  return (
    <View style={styles.rail}>
      <View style={[styles.header, { paddingHorizontal: gutter }]}>
        <Text
          role="heading"
          aria-level={2}
          style={[
            styles.title,
            { color: theme.text, fontSize: isWide ? HOME_LAYOUT.wideRailTitleFontSize : HOME_LAYOUT.railTitleFontSize },
          ]}>
          {rail.title}
        </Text>
        {isEmpty ? null : (
          <Pressable
            role="link"
            aria-label={HOME_COPY.seeAllLabel(rail.title)}
            onPress={() => onSeeAll(rail)}
            style={(state: PressableInteractionState) => [styles.seeAll, { opacity: pressableOpacity(state) }]}>
            <Text style={[styles.seeAllLabel, { color: theme.text }]}>{HOME_COPY.seeAll}</Text>
          </Pressable>
        )}
      </View>

      {isEmpty ? (
        <Text style={[styles.empty, { color: theme.textSecondary, paddingHorizontal: gutter }]}>
          {HOME_COPY.emptyGenreRail(rail.title)}
        </Text>
      ) : (
        <ScrollView
          horizontal
          // Mouse users on desktop web need the bar to reach cards past the 7th; touch users swipe.
          showsHorizontalScrollIndicator={isWide && Platform.OS === 'web'}
          contentContainerStyle={[styles.cards, { paddingHorizontal: gutter }]}>
          {rail.cards.map((card) => (
            <SeriesCard key={card.series.id} card={card} width={cardWidth} onPress={onOpenSeries} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    gap: Spacing.two + Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: Fonts.sans,
    fontWeight: '800',
  },
  seeAll: {
    minHeight: HOME_LAYOUT.minTouchTarget,
    minWidth: HOME_LAYOUT.minTouchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  seeAllLabel: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.smallFontSize + 1,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  cards: {
    gap: HOME_LAYOUT.cardGap,
    paddingBottom: Spacing.one,
  },
  empty: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.bodyFontSize,
  },
});
