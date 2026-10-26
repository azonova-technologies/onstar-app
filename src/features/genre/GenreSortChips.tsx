import { ScrollView, StyleSheet, View } from 'react-native';

import { PillButton } from '@/components/PillButton';
import { GENRE_COPY } from '@/constants/genre';
import { HOME_LAYOUT } from '@/constants/home';
import { GENRE_SORT_CHIPS } from '@/features/genre/genre-catalogue';
import type { GenreSort } from '@/types/genre';

type GenreSortChipsProps = {
  selected: GenreSort;
  onSelect: (sort: GenreSort) => void;
};

/** Wireframe 2.5 chips: Popular · Newest · Completed, single choice like Search's filters. */
export function GenreSortChips({ selected, onSelect }: GenreSortChipsProps) {
  return (
    <View testID="genre-sort" role="radiogroup" aria-label={GENRE_COPY.sortLabel}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {GENRE_SORT_CHIPS.map((chip) => (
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
    gap: HOME_LAYOUT.cardGap,
  },
});
