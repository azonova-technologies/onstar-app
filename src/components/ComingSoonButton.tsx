import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { APP_NAV_COPY, APP_NAV_LAYOUT } from '@/constants/app-nav';
import { Colors, FontFamily, Glass, Radius, Spacing } from '@/constants/theme';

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
  const isPrimary = variant === 'primary';
  const labelColor = isPrimary ? Colors.dark.onAccent : Colors.dark.text;
  const body = (
    <>
      {icon ? icon(labelColor) : null}
      <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
    </>
  );

  return (
    <Pressable role="button" aria-disabled aria-label={APP_NAV_COPY.comingSoonLabel(label)} style={styles.hit}>
      {isPrimary ? (
        <View style={[styles.button, styles.primary]}>{body}</View>
      ) : (
        <GlassSurface intensity={Glass.blurSoft} style={[styles.button, styles.secondary]}>
          {body}
        </GlassSurface>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { alignSelf: 'stretch' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: APP_NAV_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  primary: { backgroundColor: Colors.dark.accent },
  secondary: { borderRadius: Radius.pill },
  label: {
    fontFamily: FontFamily.textSemiBold,
    fontSize: APP_NAV_LAYOUT.linkFontSize,
  },
});
