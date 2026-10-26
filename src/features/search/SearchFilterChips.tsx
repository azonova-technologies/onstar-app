import { ScrollView, StyleSheet, View } from 'react-native';

import { PillButton } from '@/components/PillButton';
import { SEARCH_COPY, SEARCH_LAYOUT } from '@/constants/search';
import type { SearchFilter, SearchFilterChip } from '@/types/search';

type SearchFilterChipsProps = {
  chips: readonly SearchFilterChip[];
  selected: SearchFilter;
  onSelect: (filter: SearchFilter) => void;
};

/** Wireframe 2.4 chips, single choice like Home's genre pills. Scrolls sideways if it doesn't fit. */
export function SearchFilterChips({ chips, selected, onSelect }: SearchFilterChipsProps) {
  return (
    <View testID="search-filters" role="radiogroup" aria-label={SEARCH_COPY.filtersLabel}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {chips.map((chip) => (
          <PillButton
            key={chip.id}
            role="radio"
            label={chip.label}
            selected={chip.id === selected}
            onPress={() => onSelect(chip.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: SEARCH_LAYOUT.chipGap,
  },
});
