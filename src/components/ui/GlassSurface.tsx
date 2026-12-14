import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, Glass, Radius } from '@/constants/theme';

type GlassSurfaceProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Blur intensity 1–100. Defaults to `Glass.blur`. */
  intensity?: number;
  /** Stronger frosted fill (panels / sheets). */
  strong?: boolean;
  testID?: string;
};

function canUseLiquidGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
}

/**
 * Frosted chrome for tab bars, top nav, sheets, and floating panels.
 * No borders — depth from blur + translucent fill only.
 */
export function GlassSurface({ children, style, intensity = Glass.blur, strong = false, testID }: GlassSurfaceProps) {
  const fill = strong ? Glass.fillStrong : Glass.fill;

  if (canUseLiquidGlass()) {
    return (
      <GlassView testID={testID} glassEffectStyle="regular" tintColor={Colors.dark.background} style={[styles.base, style]}>
        {children}
      </GlassView>
    );
  }

  if (Platform.OS === 'android') {
    return (
      <View testID={testID} style={[styles.base, { backgroundColor: fill }, style]}>
        {children}
      </View>
    );
  }

  return (
    <BlurView
      testID={testID}
      intensity={intensity}
      tint="systemChromeMaterialDark"
      style={[styles.base, { backgroundColor: strong ? 'rgba(26, 28, 30, 0.45)' : 'rgba(22, 24, 26, 0.32)' }, style]}>
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    borderRadius: Radius.glass,
  },
});
