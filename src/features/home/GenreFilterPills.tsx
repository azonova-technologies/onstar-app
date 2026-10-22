import { ScrollView, StyleSheet, View } from 'react-native';

import { PillButton } from '@/components/PillButton';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { GENRES } from '@/constants/taste-picker';
import type { GenreFilter } from '@/types/home';

type GenreFilterPillsProps = {
  selected: GenreFilter;
  onSelect: (filter: GenreFilter) => void;
  gutter: number;
};

const OPTIONS: readonly { id: GenreFilter; label: string }[] = [
  { id: 'all', label: HOME_COPY.allGenres },
  ...GENRES,
];

/** Single-choice row: "All" + every catalogue genre. Scrolls sideways on phones. */
export function GenreFilterPills({ selected, onSelect, gutter }: GenreFilterPillsProps) {
  return (
    <View testID="genre-filter" role="radiogroup" aria-label={HOME_COPY.genreFilterLabel}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.row, { paddingHorizontal: gutter }]}>
        {OPTIONS.map((option) => (
          <PillButton
            key={option.id}
            role="radio"
            label={option.label}
            selected={option.id === selected}
            onPress={() => onSelect(option.id)}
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
