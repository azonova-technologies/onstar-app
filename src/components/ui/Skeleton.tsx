import { useEffect } from 'react';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Colors, Radius } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type SkeletonProps = { width?: DimensionValue; height?: DimensionValue; radius?: number; style?: StyleProp<ViewStyle> };

/** Loading placeholder. Pulses gently; static when reduced motion is on. Hidden from screen readers (the screen announces loading). */
export function Skeleton({ width = '100%', height = 16, radius = Radius.sm, style }: SkeletonProps) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    if (reduced !== false) {
      opacity.set(0.7);
      return;
    }
    opacity.set(withRepeat(withTiming(1, { duration: 900 }), -1, true));
    return () => cancelAnimation(opacity);
  }, [reduced, opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View aria-hidden style={[{ width, height, borderRadius: radius, backgroundColor: Colors.dark.backgroundSelected }, animated, style]} />;
}
