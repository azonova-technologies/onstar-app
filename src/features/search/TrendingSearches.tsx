import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SEARCH_COPY, SEARCH_LAYOUT } from '@/constants/search';
import { Fonts, Spacing } from '@/constants/theme';
import { SearchSection } from '@/features/search/SearchSection';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type TrendingSearchesProps = {
  queries: readonly string[];
  onSearch: (query: string) => void;
};

/** Wireframe 2.3 "Trending searches": numbered rows split by hairlines. Hidden until loaded. */
export function TrendingSearches({ queries, onSearch }: TrendingSearchesProps) {
  const theme = useTheme();
  if (queries.length === 0) return null;

  return (
    <SearchSection testID="trending-searches" title={SEARCH_COPY.trending}>
      <View role="list">
        {queries.map((query, index) => (
          <View
            key={query}
            role="listitem"
            style={[
              index < queries.length - 1
                ? { borderBottomColor: theme.backgroundSelected, borderBottomWidth: StyleSheet.hairlineWidth }
                : null,
            ]}>
            <Pressable
              role="button"
              aria-label={query}
              onPress={() => onSearch(query)}
              style={(state: PressableInteractionState) => [styles.row, { opacity: pressableOpacity(state) }]}>
              <Text aria-hidden style={[styles.rank, { color: theme.text }]}>
                {index + 1}
              </Text>
              <Text aria-hidden numberOfLines={1} style={[styles.query, { color: theme.text }]}>
                {query}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    </SearchSection>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: SEARCH_LAYOUT.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rank: {
    width: SEARCH_LAYOUT.trendingRankWidth,
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.bodyFontSize,
    fontWeight: '700',
  },
  query: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.bodyFontSize,
  },
});
