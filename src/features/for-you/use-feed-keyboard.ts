import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { feedKeyAction, type FeedKeyEvent } from '@/features/for-you/feed-navigation';
import type { FeedKeyAction } from '@/types/for-you';

type KeyTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

function defaultTarget(): KeyTarget | null {
  return Platform.OS === 'web' && typeof document !== 'undefined' ? document : null;
}

/**
 * Web shortcuts (all widths): ↑ / ↓, Space, M, L. Ignored while focus is on a button, link or
 * field, so Space still presses the focused button. Arrow keys and Space don't scroll the page.
 */
export function useFeedKeyboard(
  enabled: boolean,
  onAction: (action: FeedKeyAction) => void,
  target: KeyTarget | null = defaultTarget(),
): void {
  const handler = useRef(onAction);

  useEffect(() => {
    handler.current = onAction;
  });

  useEffect(() => {
    if (!enabled || !target) return;
    const listener = (event: Event) => {
      const keyEvent = event as Event & FeedKeyEvent;
      const action = feedKeyAction(keyEvent);
      if (!action) return;
      event.preventDefault();
      handler.current(action);
    };
    target.addEventListener('keydown', listener);
    return () => target.removeEventListener('keydown', listener);
  }, [enabled, target]);
}
