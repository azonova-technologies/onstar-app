import { Image } from 'expo-image';
import { Animated, Easing, StyleSheet } from 'react-native';

import { SPLASH_ANIMATION, SPLASH_COPY, SPLASH_STAR, SPLASH_STEPS } from '@/constants/splash';
import { Colors } from '@/constants/theme';

const MARK = require('../../../assets/brand/onstar-mark.png');
const SHINE = require('../../../assets/brand/onstar-mark-shine.png');

type BrandMarkProps = {
  size: number;
  /** The splash timeline, 0 to 1. */
  progress: Animated.Value;
  /** Reduced motion: no scale, glow or sweep; the mark just fades in. */
  still?: boolean;
};

// The native driver rejects `easing` on interpolate, so the curve is sampled into extra stops.
const STOPS = 8;
const range = (progress: Animated.Value, [from, to]: readonly [number, number], [a, b]: number[], easing = Easing.out(Easing.cubic)) => {
  const t = Array.from({ length: STOPS + 1 }, (_, i) => i / STOPS);
  return progress.interpolate({
    inputRange: t.map((x) => from + (to - from) * x),
    outputRange: t.map((x) => a + (b - a) * easing(x)),
    extrapolate: 'clamp',
  });
};

/**
 * The logo, animated from its own features: it scales in, the star pulses with an accent glow, one
 * light sweep crosses the faces. The sweep is a white copy of the mark inside a thin slanted window;
 * the copy is counter-moved so it stays still while the window travels, which clips it to the mark's shape.
 */
export function BrandMark({ size, progress, still = false }: BrandMarkProps) {
  const opacity = still ? progress : range(progress, SPLASH_STEPS.mark, [0, 1]);
  const scale = still ? 1 : range(progress, SPLASH_STEPS.mark, [SPLASH_ANIMATION.markStartScale, 1]);

  const starX = SPLASH_STAR.x * size;
  const starY = SPLASH_STAR.y * size;
  const glowSize = SPLASH_STAR.r * 2 * size;
  const [g0, g1] = SPLASH_STEPS.star;
  const glowOpacity = progress.interpolate({ inputRange: [g0, (g0 + g1) / 2, g1], outputRange: [0, 0.9, 0], extrapolate: 'clamp' });
  const glowScale = progress.interpolate({ inputRange: [g0, (g0 + g1) / 2, g1], outputRange: [0.7, 1.35, 1], extrapolate: 'clamp' });

  const bandW = size * SPLASH_ANIMATION.sweepWidthRatio;
  const bandH = size * 1.7;
  const travel = size * 1.1;
  const sweepX = range(progress, SPLASH_STEPS.sweep, [-travel, travel], Easing.inOut(Easing.quad));
  const sweepBack = Animated.multiply(sweepX, -1);
  const angle = `${SPLASH_ANIMATION.sweepAngleDeg}deg`;
  const angleBack = `${-SPLASH_ANIMATION.sweepAngleDeg}deg`;
  const sweepOpacity = progress.interpolate({ inputRange: [SPLASH_STEPS.sweep[0], SPLASH_STEPS.sweep[0] + 0.02, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });

  return (
    <Animated.View
      testID="brand-mark"
      role="img"
      aria-label={SPLASH_COPY.logoLabel}
      style={{ width: size, height: size, opacity, transform: [{ scale }] }}>
      <Image source={MARK} style={StyleSheet.absoluteFill} contentFit="contain" accessibilityIgnoresInvertColors />
      {/* Always mounted (hidden when still): swapping native-animated nodes mid-flight crashes. */}
      {(
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glow,
              {
                left: starX - glowSize / 2,
                top: starY - glowSize / 2,
                width: glowSize,
                height: glowSize,
                borderRadius: glowSize / 2,
                opacity: still ? 0 : glowOpacity,
                transform: [{ scale: glowScale }],
              },
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.band,
              {
                left: (size - bandW) / 2,
                top: (size - bandH) / 2,
                width: bandW,
                height: bandH,
                opacity: still ? 0 : sweepOpacity,
                transform: [{ translateX: sweepX }, { rotate: angle }],
              },
            ]}>
            <Animated.View
              style={{
                position: 'absolute',
                left: (bandW - size) / 2,
                top: (bandH - size) / 2,
                width: size,
                height: size,
                opacity: 0.5,
                transform: [{ rotate: angleBack }, { translateX: sweepBack }],
              }}>
              <Image source={SHINE} style={StyleSheet.absoluteFill} contentFit="contain" accessibilityIgnoresInvertColors />
            </Animated.View>
          </Animated.View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    backgroundColor: Colors.dark.accentSoft,
    boxShadow: `0 0 36px 14px ${Colors.dark.accent}`,
  },
  band: { position: 'absolute', overflow: 'hidden' },
});
