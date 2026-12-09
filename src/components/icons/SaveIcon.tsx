import { Bookmark } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Colors } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type SaveIconProps = {
  saved: boolean;
  size?: number;
  /** Outline colour while not saved. */
  color?: string;
};

/**
 * The bookmark for Save / My List. Saved: solid, in the accent (like the heart fills when liked);
 * not saved: outline. Pops once when the state flips, never with reduced motion. The light haptic
 * comes from `useSeriesSave().toggle`, so every Save button feels the same.
 */
export function SaveIcon({ saved, size = 22, color = Colors.dark.text }: SaveIconProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const was = useRef(saved);
  useEffect(() => {
    if (was.current === saved) return;
    was.current = saved;
    if (reduced === false) scale.set(withSequence(withTiming(1.3, { duration: 90 }), withSpring(1, { damping: 8, stiffness: 220 })));
  }, [saved, reduced, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const tint = saved ? Colors.dark.accentText : color;
  return (
    <Animated.View style={pop}>
      <Bookmark size={size} color={tint} fill={saved ? tint : 'none'} aria-hidden />
    </Animated.View>
  );
}
