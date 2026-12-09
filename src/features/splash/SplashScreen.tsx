import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { SPLASH_ANIMATION, SPLASH_COPY, SPLASH_LAYOUT, SPLASH_STEPS } from '@/constants/splash';
import { Fonts, Spacing } from '@/constants/theme';
import { BrandMark } from '@/features/splash/BrandMark';
import { useEntranceAnimation } from '@/features/splash/use-entrance-animation';
import { useLaunchRedirect } from '@/features/splash/use-launch-redirect';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/**
 * Wireframe 1.1. Shown while the session restores; the restore runs in parallel (`useLaunchRedirect`),
 * and the app opens once both the animation and the restore are done. The first frame is the plain
 * background, the same colour as the native splash, so nothing flashes between the two.
 */
export function SplashScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const progress = useEntranceAnimation(reducedMotion);
  useLaunchRedirect();

  const still = reducedMotion === true;
  const markSize = Math.round(Math.min(SPLASH_LAYOUT.markMaxSize, width * SPLASH_LAYOUT.markWidthRatio));
  const [t0, t1] = still ? [0, 1] : SPLASH_STEPS.text;
  const textOpacity = progress.interpolate({ inputRange: [t0, t1], outputRange: [0, 1], extrapolate: 'clamp' });
  // `easing` on interpolate is rejected by the native driver, so the curve is sampled into stops.
  const offsetFrom = still ? 0 : SPLASH_ANIMATION.textStartOffsetY;
  const stops = Array.from({ length: 9 }, (_, i) => i / 8);
  const textOffsetY = progress.interpolate({
    inputRange: stops.map((x) => t0 + (t1 - t0) * x),
    outputRange: stops.map((x) => offsetFrom * (1 - Easing.out(Easing.cubic)(x))),
    extrapolate: 'clamp',
  });

  return (
    <View testID="splash-screen" aria-busy style={[styles.container, { backgroundColor: theme.background }]}>
      <BrandMark size={markSize} progress={progress} still={still} />

      <Animated.View testID="splash-text" style={[styles.textBlock, { opacity: textOpacity, transform: [{ translateY: textOffsetY }] }]}>
        <Text role="heading" aria-level={1} style={[styles.appName, { color: theme.text }]}>
          {SPLASH_COPY.appName}
        </Text>
        <Text style={[styles.tagline, { color: theme.textSecondary }]}>{SPLASH_COPY.tagline}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  textBlock: { alignItems: 'center', gap: Spacing.two },
  appName: { fontFamily: Fonts.sans, fontSize: SPLASH_LAYOUT.appNameFontSize, fontWeight: '800', textAlign: 'center' },
  tagline: { fontFamily: Fonts.sans, fontSize: SPLASH_LAYOUT.taglineFontSize, textAlign: 'center' },
});
