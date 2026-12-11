import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { Colors, Gradients, Layout, Motion, Radius, Spacing, Type } from '@/constants/theme';
import { HOVER, HOVER_TRANSITION, liftStyle, useMouseHover } from '@/hooks/use-mouse-hover';

/** The sweep band, as a share of the tile's width. */
const SHEEN_WIDTH = 0.6;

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
  /**
   * Set when the tiles filter in place (Categories): the tile is a radio, the chosen one gets a ring
   * and the rest dim. Left out, the tile is a link to the genre page.
   */
  selected?: boolean;
};

/** Gradient tile for "Browse genres" and the taste picker. The gradient is stable per genre id. */
export function GenreTile({ id, label, icon, width, onPress, selected }: GenreTileProps) {
  const filter = selected !== undefined;
  const { hovered, moving, hoverProps } = useMouseHover();
  const band = width * SHEEN_WIDTH;
  return (
    <Pressable
      role={filter ? 'radio' : 'link'}
      aria-checked={filter ? selected : undefined}
      aria-label={label}
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => [{ width, opacity: pressed ? 0.85 : filter && !selected && !hovered ? 0.7 : 1 }, HOVER_TRANSITION, liftStyle(moving, HOVER.lift, 1)]}>
      <GradientBox
        gradient={pickGradient(Gradients.genre, id)}
        direction="diagonal"
        style={[styles.tile, selected ? styles.tileOn : null, { height: Math.max(Layout.minTouchTarget, width * 0.55) }]}>
        <Text numberOfLines={2} style={[Type.title3, styles.tileLabel]}>
          {label}
        </Text>
        {icon ? <View style={styles.tileIcon}>{icon}</View> : null}
        {/* Hover (audit H2-C): a light band sweeps across once; it jumps back unseen, outside the tile. */}
        <GradientBox
          gradient={Gradients.sheen}
          direction="diagonal"
          style={[
            styles.sheen,
            { width: band },
            HOVER_TRANSITION,
            { transitionDuration: moving ? `${Motion.slow}ms` : '0ms', transform: [{ translateX: moving ? width : -band }] } as ViewStyle,
          ]}
        />
      </GradientBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: Layout.minTouchTarget, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', borderWidth: 1.5 },
  chipOn: { backgroundColor: Colors.dark.accent, borderColor: Colors.dark.accent },
  chipOff: { backgroundColor: Colors.dark.backgroundElement, borderColor: Colors.dark.border },
  tile: { borderRadius: Radius.lg, padding: Spacing.three, justifyContent: 'flex-end', overflow: 'hidden' },
  // The chosen filter: a white ring inside the tile, so the tile keeps its size.
  tileOn: { borderWidth: 2, borderColor: Colors.dark.onVideo },
  tileLabel: { color: Colors.dark.onVideo, textShadowColor: Colors.dark.textShadow, textShadowRadius: 6 },
  tileIcon: { position: 'absolute', top: Spacing.three, right: Spacing.three, opacity: 0.9 },
  sheen: { position: 'absolute', top: 0, bottom: 0, left: 0, pointerEvents: 'none' },
});
