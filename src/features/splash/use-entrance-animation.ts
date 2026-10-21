import { useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { SPLASH_TIMING } from '@/constants/splash';

// The native driver doesn't exist on web; there react-native-web animates via CSS-compatible style updates.
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * One 0→1 progress value drives every entrance style (opacity / transform only).
 * Stays at 0 until reduced-motion is known; jumps straight to 1 when motion is reduced.
 */
export function useEntranceAnimation(reducedMotion: boolean | null): Animated.Value {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducedMotion === null) return;

    if (reducedMotion) {
      progress.setValue(1);
      return;
    }

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: SPLASH_TIMING.entranceDurationMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    animation.start();

    return () => animation.stop();
  }, [progress, reducedMotion]);

  return progress;
}
