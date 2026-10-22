import { FOR_YOU_FEED, FOR_YOU_WHEEL_THRESHOLD } from '@/constants/for-you';
import type { FeedKeyAction, PlayIntent } from '@/types/for-you';

export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(Math.max(index, 0), count - 1);
}

/** Card under the viewport after a scroll: the one more than half visible. */
export function indexFromOffset(offset: number, pageHeight: number, count: number): number {
  if (pageHeight <= 0) return 0;
  return clampIndex(Math.round(offset / pageHeight), count);
}

/**
 * Cards that keep a mounted player: the previous one (warm for a swipe back), the active one,
 * and the next two (preloaded, per the wireframe). Everything else shows its poster only.
 */
export function isInPlayerWindow(index: number, activeIndex: number): boolean {
  return index >= activeIndex - FOR_YOU_FEED.keepBehind && index <= activeIndex + FOR_YOU_FEED.preloadAhead;
}

export function shouldLoadMore(activeIndex: number, loadedCount: number): boolean {
  return loadedCount > 0 && loadedCount - 1 - activeIndex < FOR_YOU_FEED.loadMoreThreshold;
}

/**
 * Should the active card be playing? Reduced motion (or not knowing yet) means no autoplay:
 * the card waits for Play. A user's own play / pause always wins.
 */
export function isPlaybackWanted(intent: PlayIntent, reducedMotion: boolean | null): boolean {
  if (intent === 'playing') return true;
  if (intent === 'paused') return false;
  return reducedMotion === false;
}

/** Single tap / Space / Play button: flip whatever is happening now. */
export function toggledIntent(isPlayingNow: boolean): PlayIntent {
  return isPlayingNow ? 'paused' : 'playing';
}

/** One wheel / trackpad event → one step, or nothing for tiny movements. */
export function wheelStep(deltaY: number): -1 | 0 | 1 {
  if (deltaY >= FOR_YOU_WHEEL_THRESHOLD) return 1;
  if (deltaY <= -FOR_YOU_WHEEL_THRESHOLD) return -1;
  return 0;
}

/** The parts of a DOM KeyboardEvent the shortcuts need (keeps this testable without a DOM). */
export type FeedKeyEvent = {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  target: unknown;
};

type FocusTarget = {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
};

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A']);
const INTERACTIVE_ROLES = new Set(['button', 'link', 'checkbox', 'radio', 'tab', 'switch', 'textbox', 'slider', 'menuitem']);

/** Focus is on something that handles keys itself (a button, link, field…). */
export function isInteractiveTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const element = target as FocusTarget;
  if (element.isContentEditable) return true;
  if (element.tagName && INTERACTIVE_TAGS.has(element.tagName.toUpperCase())) return true;
  const role = element.getAttribute?.('role');
  return role ? INTERACTIVE_ROLES.has(role) : false;
}

/** ↑ / ↓ previous / next · Space play/pause · M mute · L like. Null = leave the key alone. */
export function feedKeyAction(event: FeedKeyEvent): FeedKeyAction | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (isInteractiveTarget(event.target)) return null;
  switch (event.key) {
    case 'ArrowDown':
      return 'next';
    case 'ArrowUp':
      return 'previous';
    case ' ':
    case 'Spacebar':
      return 'toggle-play';
    case 'm':
    case 'M':
      return 'toggle-mute';
    case 'l':
    case 'L':
      return 'like';
    default:
      return null;
  }
}
