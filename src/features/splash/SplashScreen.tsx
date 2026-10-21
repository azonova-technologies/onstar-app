import { Animated, StyleSheet, Text, View } from 'react-native';

import { SPLASH_ANIMATION, SPLASH_COPY, SPLASH_LAYOUT } from '@/constants/splash';
import { Fonts, Spacing } from '@/constants/theme';
import { BrandMark } from '@/features/splash/BrandMark';
import { useEntranceAnimation } from '@/features/splash/use-entrance-animation';
import { useLaunchRedirect } from '@/features/splash/use-launch-redirect';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/** Wireframe 1.1 — shown while the launch route resolves, then hands off automatically. */
export function SplashScreen() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useEntranceAnimation(reducedMotion);
  useLaunchRedirect();

  const logoScale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [SPLASH_ANIMATION.logoStartScale, 1],
  });
  const textOpacity = progress.interpolate({
    inputRange: [SPLASH_ANIMATION.textFadeStartProgress, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const textOffsetY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [SPLASH_ANIMATION.textStartOffsetY, 0],
  });

  return (
    <View testID="splash-screen" aria-busy style={[styles.container, { backgroundColor: theme.background }]}>
      <Animated.View style={{ opacity: progress, transform: [{ scale: logoScale }] }}>
        <BrandMark />
      </Animated.View>

      <Animated.View
        testID="splash-text"
        style={[styles.textBlock, { opacity: textOpacity, transform: [{ translateY: textOffsetY }] }]}>
        <Text role="heading" aria-level={1} style={[styles.appName, { color: theme.text }]}>
          {SPLASH_COPY.appName}
        </Text>
        <Text style={[styles.tagline, { color: theme.textSecondary }]}>
          {SPLASH_COPY.tagline}
        </Text>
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
    gap: Spacing.four,
  },
  textBlock: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  appName: {
    fontFamily: Fonts.sans,
    fontSize: SPLASH_LAYOUT.appNameFontSize,
    fontWeight: '800',
    textAlign: 'center',
  },
  tagline: {
    fontFamily: Fonts.sans,
    fontSize: SPLASH_LAYOUT.taglineFontSize,
    textAlign: 'center',
  },
});
