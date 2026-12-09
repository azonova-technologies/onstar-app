import { useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { SPLASH_TIMING } from '@/constants/splash';
import { SPLASH_DURATION_MS } from '@/constants/config';

// The native driver doesn't exist on web; there react-native-web animates via CSS-compatible style updates.
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * One 0→1 timeline drives the whole splash (opacity / transform only, so it runs on the UI thread).
 * Stays at 0 until reduced-motion is known; with reduced motion it is a short plain fade.
 */
export function useEntranceAnimation(reducedMotion: boolean | null): Animated.Value {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducedMotion === null) return;
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: reducedMotion ? SPLASH_TIMING.reducedFadeMs : SPLASH_DURATION_MS,
      easing: reducedMotion ? Easing.out(Easing.quad) : Easing.linear,
      // The reduced-motion fade is 240 ms of opacity only, so the JS driver costs nothing and stays inspectable.
      useNativeDriver: USE_NATIVE_DRIVER && !reducedMotion,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reducedMotion]);

  return progress;
}
