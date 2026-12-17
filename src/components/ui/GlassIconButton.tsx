import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { Glass, Layout, Radius } from '@/constants/theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type GlassIconButtonProps = {
  label: string;
  onPress: () => void;
  children: ReactNode;
  /** Visual disc size; hit target stays at least `Layout.minTouchTarget`. */
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  disabled?: boolean;
  /** Toggle buttons (e.g. Save): the pressed state, announced to assistive tech. Omit for plain buttons. */
  pressed?: boolean;
};

/** Sleek frosted disc for icon actions — blur glass, no border. */
export function GlassIconButton({
  label,
  onPress,
  children,
  size = 40,
  style,
  testID,
  disabled,
  pressed,
}: GlassIconButtonProps) {
  const hit = Math.max(Layout.minTouchTarget, size);
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={label}
      aria-disabled={disabled || undefined}
      {...(pressed !== undefined ? { 'aria-pressed': pressed } : null)}
      onPress={disabled ? undefined : onPress}
      style={(state: PressableInteractionState) => [
        styles.hit,
        { width: hit, height: hit, opacity: disabled ? 0.4 : pressableOpacity(state) },
        style,
      ]}>
      <GlassSurface intensity={Glass.blurSoft} style={[styles.disc, { width: size, height: size, borderRadius: Radius.pill }]}>
        {children}
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { alignItems: 'center', justifyContent: 'center' },
  disc: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
