import { StyleSheet, View } from 'react-native';

import { TASTE_PICKER_LAYOUT } from '@/constants/taste-picker';
import { TasteChip } from '@/features/taste-picker/TasteChip';
import type { TasteOption } from '@/types/taste-picker';

type TasteChipGroupProps<Id extends string> = {
  /** Accessible name for the group (screen readers announce it on entry). */
  label: string;
  options: readonly TasteOption<Id>[];
  selected: readonly Id[];
  onToggle: (id: Id) => void;
  disabled: boolean;
};

/** Wrapping row of chips; reading and Tab order follow the wireframe order. */
export function TasteChipGroup<Id extends string>({
  label,
  options,
  selected,
  onToggle,
  disabled,
}: TasteChipGroupProps<Id>) {
  return (
    <View role="group" aria-label={label} style={styles.row}>
      {options.map((option) => (
        <TasteChip
          key={option.id}
          label={option.label}
          selected={selected.includes(option.id)}
          onToggle={() => onToggle(option.id)}
          disabled={disabled}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TASTE_PICKER_LAYOUT.chipGap,
  },
});
