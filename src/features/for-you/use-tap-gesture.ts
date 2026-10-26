import { useEffect, useRef } from 'react';

import { FOR_YOU_TIMING } from '@/constants/for-you';

type TapHandlers = {
  onSingleTap: () => void;
  onDoubleTap: () => void;
};

/**
 * Tells one tap from two. A single tap fires only after the double-tap window passes with no
 * second tap, so a double tap never also pauses. Returns the `onPress` handler.
 */
export function useTapGesture({ onSingleTap, onDoubleTap }: TapHandlers): () => void {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handlers = useRef({ onSingleTap, onDoubleTap });

  useEffect(() => {
    handlers.current = { onSingleTap, onDoubleTap };
  });

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      handlers.current.onDoubleTap();
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      handlers.current.onSingleTap();
    }, FOR_YOU_TIMING.doubleTapMs);
  };
}
