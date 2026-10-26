import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { HOME_LAYOUT } from '@/constants/home';
import { SEARCH_COPY, SEARCH_LAYOUT } from '@/constants/search';
import { Fonts, Spacing } from '@/constants/theme';
import { SearchSection } from '@/features/search/SearchSection';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type RecentSearchesProps = {
  items: readonly string[];
  onSearch: (query: string) => void;
  onRemove: (query: string) => void;
  onClear: () => void;
};

/** Wireframe 2.3 "Recent": chips that run the search, each with its own ×, plus Clear. Hidden when empty. */
export function RecentSearches({ items, onSearch, onRemove, onClear }: RecentSearchesProps) {
  const theme = useTheme();
  if (items.length === 0) return null;

  const clearButton = (
    <Pressable
      role="button"
      aria-label={SEARCH_COPY.clearRecentLabel}
      onPress={onClear}
      style={(state: PressableInteractionState) => [styles.clearRecent, { opacity: pressableOpacity(state) }]}>
      <Text style={[styles.clearLabel, { color: theme.text }]}>{SEARCH_COPY.clearRecent}</Text>
    </Pressable>
  );

  return (
    <SearchSection testID="recent-searches" title={SEARCH_COPY.recent} action={clearButton}>
      <View role="list" style={styles.chips}>
        {items.map((query) => (
          // Two separate buttons in one pill: a link inside a button isn't allowed for screen readers.
          <View key={query} role="listitem" style={[styles.chip, { borderColor: theme.text }]}>
            <Pressable
              role="button"
              aria-label={query}
              onPress={() => onSearch(query)}
              style={(state: PressableInteractionState) => [styles.chipLabelArea, { opacity: pressableOpacity(state) }]}>
              <Text numberOfLines={1} style={[styles.chipLabel, { color: theme.text }]}>
                {query}
              </Text>
            </Pressable>
            <Pressable
              role="button"
              aria-label={SEARCH_COPY.removeRecentLabel(query)}
              onPress={() => onRemove(query)}
              style={(state: PressableInteractionState) => [styles.remove, { opacity: pressableOpacity(state) }]}>
              <CloseIcon color={theme.text} size={SEARCH_LAYOUT.closeIconSize * 0.75} />
            </Pressable>
          </View>
        ))}
      </View>
    </SearchSection>
  );
}

const styles = StyleSheet.create({
  clearRecent: {
    minHeight: SEARCH_LAYOUT.minTouchTarget,
    minWidth: SEARCH_LAYOUT.minTouchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  clearLabel: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.linkFontSize,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SEARCH_LAYOUT.chipGap,
  },
  chip: {
    maxWidth: '100%',
    minHeight: HOME_LAYOUT.pillMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: HOME_LAYOUT.pillRadius,
    borderWidth: HOME_LAYOUT.pillBorderWidth,
  },
  chipLabelArea: {
    flexShrink: 1,
    minHeight: SEARCH_LAYOUT.minTouchTarget,
    justifyContent: 'center',
    paddingLeft: Spacing.three,
    paddingRight: Spacing.one,
  },
  chipLabel: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.pillFontSize,
    fontWeight: '600',
  },
  remove: {
    width: SEARCH_LAYOUT.minTouchTarget,
    minHeight: SEARCH_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
