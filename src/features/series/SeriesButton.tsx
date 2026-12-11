import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Sheen } from '@/components/ui/Sheen';

import { SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { HOVER_TRANSITION, PRESS_SCALE } from '@/hooks/use-mouse-hover';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type SeriesButtonProps = {
  /** Drawn text; omit for an icon-only button (then `accessibilityLabel` is required). */
  label?: string;
  accessibilityLabel?: string;
  variant: 'primary' | 'outline';
  onPress: () => void;
  /** Leading icon, drawn in the label colour. */
  icon?: (color: string) => ReactNode;
  /** Toggle buttons (Like, My List, Save): `aria-pressed`. */
  pressed?: boolean;
  /** Stretch to fill the row (phone Play). */
  grow?: boolean;
  height?: number;
  testID?: string;
  /** Hover light sweep, for the one call to action on a card (P4). */
  sheen?: boolean;
};

/** Primary (inverted) or outlined button used across the Series page. At least 44 × 44. */
export function SeriesButton({
  label,
  accessibilityLabel,
  variant,
  onPress,
  icon,
  pressed,
  grow,
  height = SERIES_LAYOUT.minTouchTarget,
  testID,
  sheen = false,
}: SeriesButtonProps) {
  const theme = useTheme();
  // P2 (2026-12-11): hover brightens the border and lifts 1 px (mouse only, not under reduced motion); a press sinks to 0.97.
  const reduced = useReducedMotion();
  // Hover never fires on phones, so this only gates motion; the press scale (M3) applies everywhere.
  const canMove = reduced === false;
  const isPrimary = variant === 'primary';
  const color = isPrimary ? theme.onAccent : theme.text;

  return (
    <Pressable
      role="button"
      aria-label={accessibilityLabel}
      aria-pressed={pressed}
      accessibilityState={pressed === undefined ? undefined : { selected: pressed }}
      testID={testID}
      onPress={onPress}
      style={(state: PressableInteractionState) => [
        styles.button,
        grow ? styles.grow : null,
        HOVER_TRANSITION,
        {
          minHeight: height,
          backgroundColor: isPrimary ? theme.accent : 'transparent',
          borderColor: isPrimary ? theme.accent : state.hovered ? theme.text : theme.borderStrong,
          paddingHorizontal: label ? Spacing.three : 0,
          minWidth: label ? undefined : height,
          opacity: pressableOpacity(state),
          transform: canMove && state.pressed ? [{ scale: PRESS_SCALE }] : [{ translateY: canMove && state.hovered ? -1 : 0 }],
        },
      ]}>
      {(state: PressableInteractionState) => (
        <>
          {icon ? icon(color) : null}
          {label ? <Text style={[styles.label, { color }]}>{label}</Text> : null}
          {sheen ? <Sheen active={canMove && Boolean(state.hovered)} /> : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: SERIES_LAYOUT.buttonRadius,
    borderWidth: 1.5,
    // Keeps the hover sweep inside the rounded button.
    overflow: 'hidden',
  },
  grow: {
    flex: 1,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '700',
  },
});
