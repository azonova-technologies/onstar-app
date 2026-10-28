import type { RefObject } from 'react';
import { AccessibilityInfo, Platform, type HostInstance } from 'react-native';

type Focusable = { focus?: () => void };

/** Keyboard focus on web; screen-reader focus on iOS / Android. Nothing when `node` is missing. */
export function moveFocus(node: unknown): void {
  if (!node) return;
  if (Platform.OS === 'web') (node as Focusable).focus?.();
  else AccessibilityInfo.sendAccessibilityEvent(node as HostInstance, 'focus');
}

/** How long to wait for a focus target that isn't drawn yet (e.g. the rail of a page just paged to). */
export const FOCUS_RETRIES = 10;
export const FOCUS_RETRY_MS = 50;

/**
 * Moves focus to `ref` once it is drawn, retrying for up to 0.5 s (3.3-K). Returns a cancel
 * function for effect clean-ups.
 */
export function focusWhenReady(ref: RefObject<unknown>): () => void {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout>;
  const attempt = () => {
    if (ref.current || tries >= FOCUS_RETRIES) {
      moveFocus(ref.current);
      return;
    }
    tries += 1;
    timer = setTimeout(attempt, FOCUS_RETRY_MS);
  };
  timer = setTimeout(attempt, 0);
  return () => clearTimeout(timer);
}
