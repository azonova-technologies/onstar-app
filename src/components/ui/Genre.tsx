import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { GenreIcon } from '@/components/ui/genre-icons';
import { Colors, Glass, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { cardTransform, HOVER, HOVER_TRANSITION, useMouseHover } from '@/hooks/use-mouse-hover';

type GenreChipProps = { label: string; selected?: boolean; onPress: () => void };

/** Filter chip. Selected = Harbor fill; idle = frosted glass. */
export function GenreChip({ label, selected = false, onPress }: GenreChipProps) {
  const labelNode = (
    <Text style={[Type.caption, { color: selected ? Colors.dark.onAccent : Colors.dark.text }]}>{label}</Text>
  );
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [{ opacity: pressed ? 0.8 : hovered ? 0.92 : 1 }]}>
      {selected ? <View style={[styles.chip, styles.chipOn]}>{labelNode}</View> : (
        <GlassSurface intensity={Glass.blurSoft} style={[styles.chip, styles.chipOff]}>
          {labelNode}
        </GlassSurface>
      )}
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
  const { hovered, moving, canMove, hoverProps } = useMouseHover();
  return (
    <Pressable
      role={filter ? 'radio' : 'link'}
      aria-checked={filter ? selected : undefined}
      aria-label={label}
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => [{ width, opacity: pressed ? 0.85 : filter && !selected && !hovered ? 0.7 : 1 }, HOVER_TRANSITION, cardTransform(pressed, canMove, moving, HOVER.lift, 1)]}>
      <GradientBox
        gradient={pickGradient(Gradients.genre, id)}
        direction="diagonal"
        style={[styles.tile, selected ? styles.tileOn : null, { height: Math.max(Layout.minTouchTarget, width * 0.55) }]}>
        <Text numberOfLines={2} style={[Type.title3, styles.tileLabel]}>
          {label}
        </Text>
        {icon ? <View style={styles.tileIcon}>{icon}</View> : null}
      </GradientBox>
    </Pressable>
  );
}

/**
 * A genre in its Categories-tile colours and icon (Series page, desktop hero). With `onPress` it is a
 * link to the genre that lifts and sweeps on mouse hover (P3); without, a static label.
 */
export function GenreBadge({ id, label, onPress }: { id: string; label: string; onPress?: () => void }) {
  const { canMove, hoverProps } = useMouseHover();
  const badge = (
    <GradientBox gradient={pickGradient(Gradients.genre, id)} direction="diagonal" style={styles.badge}>
      <GenreIcon id={id} size={16} color={Colors.dark.onVideo} />
      <Text style={[Type.caption, { color: Colors.dark.onVideo }]}>{label}</Text>
    </GradientBox>
  );
  if (!onPress) return badge;
  return (
    <Pressable
      role="link"
      aria-label={label}
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }, HOVER_TRANSITION, cardTransform(pressed, canMove, false, -2, 1)]}>
      {badge}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: Layout.minTouchTarget, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  chipOn: { backgroundColor: Colors.dark.accent },
  chipOff: { borderRadius: Radius.pill },
  tile: { borderRadius: Radius.lg, padding: Spacing.three, justifyContent: 'flex-end', overflow: 'hidden' },
  // Selected filter: slight lift via opacity on siblings; keep tile size stable.
  tileOn: { opacity: 1 },
  tileLabel: { color: Colors.dark.onVideo, textShadowColor: Colors.dark.textShadow, textShadowRadius: 6 },
  tileIcon: { position: 'absolute', top: Spacing.three, right: Spacing.three, opacity: 0.9 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    paddingHorizontal: Spacing.three - Spacing.one,
    paddingVertical: Spacing.one + 3,
  },
});
