import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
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
}: SeriesButtonProps) {
  const theme = useTheme();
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
        {
          minHeight: height,
          backgroundColor: isPrimary ? theme.accent : 'transparent',
          borderColor: isPrimary ? theme.accent : theme.borderStrong,
          paddingHorizontal: label ? Spacing.three : 0,
          minWidth: label ? undefined : height,
          opacity: pressableOpacity(state),
        },
      ]}>
      {icon ? icon(color) : null}
      {label ? <Text style={[styles.label, { color }]}>{label}</Text> : null}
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
