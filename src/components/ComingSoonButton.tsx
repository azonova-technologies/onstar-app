import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { APP_NAV_COPY, APP_NAV_LAYOUT } from '@/constants/app-nav';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ComingSoonButtonProps = {
  label: string;
  variant: 'primary' | 'secondary';
  /** Optional leading icon, drawn in the label colour by the caller. */
  icon?: (color: string) => ReactNode;
};

/**
 * Drawn as in the wireframe but not wired up yet (Get coins, app-store links, My List).
 * Stays focusable so keyboard and screen-reader users hear "coming soon" instead of nothing.
 */
export function ComingSoonButton({ label, variant, icon }: ComingSoonButtonProps) {
  const theme = useTheme();
  const isPrimary = variant === 'primary';
  const labelColor = isPrimary ? theme.background : theme.text;

  return (
    <Pressable
      role="button"
      aria-disabled
      aria-label={APP_NAV_COPY.comingSoonLabel(label)}
      style={[
        styles.button,
        { backgroundColor: isPrimary ? theme.text : 'transparent', borderColor: theme.text },
      ]}>
      {icon ? icon(labelColor) : null}
      <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: APP_NAV_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: APP_NAV_LAYOUT.buttonRadius,
    borderWidth: APP_NAV_LAYOUT.borderWidth,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: APP_NAV_LAYOUT.linkFontSize,
    fontWeight: '700',
  },
});
