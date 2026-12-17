import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { ONBOARDING_INTERACTION } from '@/constants/onboarding';
import { SEARCH_LAYOUT } from '@/constants/search';
import { Colors, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';
import type { PressableInteractionState } from '@/types/onboarding';
import type { TasteOption, WebKeyboardProps } from '@/types/taste-picker';

type TasteTileGridProps<Id extends string> = {
  /** Accessible name for the group (screen readers announce it on entry). */
  label: string;
  options: readonly TasteOption<Id>[];
  selected: readonly Id[];
  onToggle: (id: Id) => void;
  disabled: boolean;
  /** Width of the column the grid fills; the tiles share it across `columns`. */
  width: number;
  columns: number;
  /** Draws the option's icon, given the id and the colour to use (genres only). */
  renderIcon?: (id: Id, color: string) => ReactNode;
};

/**
 * Categories-style gradient tiles as a multi-select grid (checkbox semantics, like the chips):
 * the desktop panel's genres and languages. Reading and Tab order follow the option order.
 */
export function TasteTileGrid<Id extends string>({ label, options, selected, onToggle, disabled, width, columns, renderIcon }: TasteTileGridProps<Id>) {
  const tileWidth = Math.floor((width - SEARCH_LAYOUT.genreGap * (columns - 1)) / columns);
  return (
    <View role="group" aria-label={label} style={styles.grid}>
      {options.map((option) => (
        <TasteTile
          key={option.id}
          label={option.label}
          width={tileWidth}
          selected={selected.includes(option.id)}
          onToggle={() => onToggle(option.id)}
          disabled={disabled}
          gradientKey={option.id}
          icon={renderIcon?.(option.id, Colors.dark.onVideo)}
        />
      ))}
    </View>
  );
}

type TasteTileProps = {
  label: string;
  width: number;
  selected: boolean;
  onToggle: () => void;
  disabled: boolean;
  /** Seeds the tile gradient (the option id, stable per option as in Categories). */
  gradientKey: string;
  icon?: ReactNode;
};

function TasteTile({ label, width, selected, onToggle, disabled, gradientKey, icon }: TasteTileProps) {
  // react-native-web presses on Enter for every role but on Space only for buttons,
  // so a checkbox needs Space wired up by hand (and the page must not scroll).
  const webKeyboardProps: WebKeyboardProps =
    Platform.OS === 'web'
      ? {
          onKeyDown: (event) => {
            if (event.key !== ' ' || disabled) return;
            event.preventDefault();
            onToggle();
          },
        }
      : {};

  return (
    <Pressable
      {...webKeyboardProps}
      role="checkbox"
      aria-checked={selected}
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onToggle}
      style={({ pressed, hovered }: PressableInteractionState) => [
        {
          width,
          opacity: disabled
            ? ONBOARDING_INTERACTION.disabledOpacity
            : pressed
              ? ONBOARDING_INTERACTION.pressedOpacity
              : !selected && !hovered
                ? ONBOARDING_INTERACTION.hoveredOpacity
                : 1,
        },
      ]}>
      <GradientBox
        gradient={pickGradient(Gradients.genre, gradientKey)}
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

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SEARCH_LAYOUT.genreGap,
  },
  tile: {
    borderRadius: Radius.lg,
    padding: Spacing.three,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  // Picked: accent ring (the gradient already fills the tile); idle tiles stay ring-free.
  tileOn: {
    borderColor: Colors.dark.accent,
  },
  tileLabel: { color: Colors.dark.onVideo, textShadowColor: Colors.dark.textShadow, textShadowRadius: 6 },
  tileIcon: { position: 'absolute', top: Spacing.three, right: Spacing.three, opacity: 0.9 },
});
