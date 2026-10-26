import { useEffect, useRef } from 'react';

import { FOR_YOU_TIMING } from '@/constants/for-you';
import { wheelStep } from '@/features/for-you/feed-navigation';

type WheelTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

/**
 * Desktop: one mouse-wheel notch or trackpad swipe moves exactly one card. A trackpad sends
 * dozens of events per swipe, so after a step the rest are ignored for a short cooldown.
 */
export function useWheelPaging(target: WheelTarget | null, enabled: boolean, onStep: (step: -1 | 1) => void): void {
  const handler = useRef(onStep);
  const lastStepAt = useRef(-Infinity);

  useEffect(() => {
    handler.current = onStep;
  });

  useEffect(() => {
    if (!enabled || !target) return;
    const listener = (event: Event) => {
      const { deltaY } = event as Event & { deltaY: number };
      // The stage doesn't scroll; keep the page from scrolling (or bouncing) behind it.
      event.preventDefault();
      const step = wheelStep(deltaY);
      const now = Date.now();
      if (step === 0 || now - lastStepAt.current < FOR_YOU_TIMING.wheelCooldownMs) return;
      lastStepAt.current = now;
      handler.current(step);
    };
    target.addEventListener('wheel', listener, { passive: false });
    return () => target.removeEventListener('wheel', listener);
  }, [enabled, target]);
}
