import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SEARCH_COPY, SEARCH_LAYOUT } from '@/constants/search';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SearchEmptyStateProps = {
  query: string;
  /** Wireframe 2.4: "No results → show trending searches and genres". */
  children: ReactNode;
};

export function SearchEmptyState({ query, children }: SearchEmptyStateProps) {
  const theme = useTheme();
  return (
    <View testID="search-no-results" style={styles.container}>
      <View style={styles.message}>
        <Text role="heading" aria-level={2} style={[styles.title, { color: theme.text }]}>
          {SEARCH_COPY.noResults(query.trim())}
        </Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>{SEARCH_COPY.noResultsHint}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SEARCH_LAYOUT.sectionGap,
  },
  message: {
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.sectionTitleFontSize,
    fontWeight: '700',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.bodyFontSize,
  },
});
