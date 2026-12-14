import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Glass, Spacing } from '@/constants/theme';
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
  /** @deprecated Sheen removed — kept so call sites compile. */
  sheen?: boolean;
};

/** Primary Harbor fill or frosted glass outline — no stroked border. */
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
  const reduced = useReducedMotion();
  const canMove = reduced === false;
  const isPrimary = variant === 'primary';
  const color = isPrimary ? theme.onAccent : theme.text;
  const body = (
    <>
      {icon ? icon(color) : null}
      {label ? <Text style={[styles.label, { color }]}>{label}</Text> : null}
    </>
  );

  return (
    <Pressable
      role="button"
      aria-label={accessibilityLabel}
      aria-pressed={pressed}
      accessibilityState={pressed === undefined ? undefined : { selected: pressed }}
      testID={testID}
      onPress={onPress}
      style={(state: PressableInteractionState) => [
        styles.hit,
        grow ? styles.grow : null,
        HOVER_TRANSITION,
        {
          minHeight: height,
          minWidth: label ? undefined : height,
          opacity: pressableOpacity(state),
          transform: canMove && state.pressed ? [{ scale: PRESS_SCALE }] : [{ translateY: canMove && state.hovered ? -1 : 0 }],
        },
      ]}>
      {isPrimary ? (
        <View
          style={[
            styles.button,
            {
              minHeight: height,
              backgroundColor: theme.accent,
              paddingHorizontal: label ? Spacing.three : 0,
            },
          ]}>
          {body}
        </View>
      ) : (
        <GlassSurface
          intensity={Glass.blurSoft}
          style={[
            styles.button,
            {
              minHeight: height,
              paddingHorizontal: label ? Spacing.three : 0,
              borderRadius: SERIES_LAYOUT.buttonRadius,
            },
          ]}>
          {body}
        </GlassSurface>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { alignSelf: 'flex-start' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: SERIES_LAYOUT.buttonRadius,
    overflow: 'hidden',
  },
  grow: { flex: 1, alignSelf: 'stretch' },
  label: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '700',
  },
});
