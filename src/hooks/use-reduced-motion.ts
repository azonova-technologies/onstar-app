import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * `null` until the OS answers, so callers can hold the first frame instead of
 * starting an animation and then snapping it. On web this reads `prefers-reduced-motion`.
 */
export function useReducedMotion(): boolean | null {
  const [isReduced, setIsReduced] = useState<boolean | null>(null);

  useEffect(() => {
    let isActive = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (isActive) setIsReduced(value);
      })
      .catch(() => {
        // WHY: if we can't tell, the static presentation is the safe choice.
        if (isActive) setIsReduced(true);
      });

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduced);

    return () => {
      isActive = false;
      subscription.remove();
    };
  }, []);

  return isReduced;
}
