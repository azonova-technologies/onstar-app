import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { Colors, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';

type GenreChipProps = { label: string; selected?: boolean; onPress: () => void };

/** Filter chip. Selected = accent fill; the state is also exposed to screen readers. */
export function GenreChip({ label, selected = false, onPress }: GenreChipProps) {
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.chip,
        selected ? styles.chipOn : styles.chipOff,
        { opacity: pressed ? 0.8 : hovered ? 0.92 : 1 },
      ]}>
      <Text style={[Type.caption, { color: selected ? Colors.dark.onAccent : Colors.dark.text }]}>{label}</Text>
    </Pressable>
  );
}

type GenreTileProps = {
  id: string;
  label: string;
  /** A Lucide icon element, already sized and coloured by the caller. */
  icon?: React.ReactNode;
  width: number;
  onPress: () => void;
};

/** Gradient tile for "Browse genres" and the taste picker. The gradient is stable per genre id. */
export function GenreTile({ id, label, icon, width, onPress }: GenreTileProps) {
  return (
    <Pressable role="link" aria-label={label} onPress={onPress} style={({ pressed }) => ({ width, opacity: pressed ? 0.85 : 1 })}>
      <GradientBox gradient={pickGradient(Gradients.genre, id)} direction="diagonal" style={[styles.tile, { height: Math.max(Layout.minTouchTarget, width * 0.55) }]}>
        <Text numberOfLines={2} style={[Type.title3, styles.tileLabel]}>
          {label}
        </Text>
        {icon ? <View style={styles.tileIcon}>{icon}</View> : null}
      </GradientBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: Layout.minTouchTarget, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', borderWidth: 1.5 },
  chipOn: { backgroundColor: Colors.dark.accent, borderColor: Colors.dark.accent },
  chipOff: { backgroundColor: Colors.dark.backgroundElement, borderColor: Colors.dark.border },
  tile: { borderRadius: Radius.lg, padding: Spacing.three, justifyContent: 'flex-end', overflow: 'hidden' },
  tileLabel: { color: Colors.dark.onVideo, textShadowColor: Colors.dark.textShadow, textShadowRadius: 6 },
  tileIcon: { position: 'absolute', top: Spacing.three, right: Spacing.three, opacity: 0.9 },
});
