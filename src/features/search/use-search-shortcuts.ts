import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { ROUTES } from '@/constants/routes';
import type { FeedKeyEvent } from '@/features/for-you/feed-navigation';

type KeyTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

export type SearchKeyAction = 'focus' | 'clear' | 'cancel';

type EditableTarget = {
  tagName?: string;
  isContentEditable?: boolean;
};

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** Focus is in a field, so "/" is a character to type, not a shortcut. */
export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const element = target as EditableTarget;
  if (element.isContentEditable) return true;
  return element.tagName ? EDITABLE_TAGS.has(element.tagName.toUpperCase()) : false;
}

/** "/" opens or focuses Search from anywhere, except while typing or with Ctrl / Alt / ⌘ (decision J). */
export function isOpenSearchKey(event: FeedKeyEvent): boolean {
  if (event.altKey || event.ctrlKey || event.metaKey) return false;
  return event.key === '/' && !isEditableTarget(event.target);
}

/** On the Search screen: "/" focuses the field; Esc clears the query, then leaves Search. */
export function searchKeyAction(event: FeedKeyEvent, hasQuery: boolean): SearchKeyAction | null {
  if (isOpenSearchKey(event)) return 'focus';
  if (event.key === 'Escape' || event.key === 'Esc') return hasQuery ? 'clear' : 'cancel';
  return null;
}

function defaultTarget(): KeyTarget | null {
  return Platform.OS === 'web' && typeof document !== 'undefined' ? document : null;
}

function useKeyListener(enabled: boolean, target: KeyTarget | null, onKey: (event: Event & FeedKeyEvent) => void) {
  const handler = useRef(onKey);

  useEffect(() => {
    handler.current = onKey;
  });

  useEffect(() => {
    if (!enabled || !target) return;
    const listener = (event: Event) => handler.current(event as Event & FeedKeyEvent);
    // WHY: capture phase — react-native-web's TextInput stops keydown from bubbling, so Esc typed
    // in the search field would never reach a normal listener.
    target.addEventListener('keydown', listener, true);
    return () => target.removeEventListener('keydown', listener, true);
  }, [enabled, target]);
}

/** Web shortcuts while the Search screen is open. */
export function useSearchScreenKeys(
  enabled: boolean,
  hasQuery: boolean,
  onAction: (action: SearchKeyAction) => void,
  target: KeyTarget | null = defaultTarget(),
): void {
  useKeyListener(enabled, target, (event) => {
    const action = searchKeyAction(event, hasQuery);
    if (!action) return;
    event.preventDefault();
    onAction(action);
  });
}

function currentPathname(): string | null {
  return typeof window !== 'undefined' && window.location ? window.location.pathname : null;
}

/**
 * Mounted once in the root layout (web only): "/" on any other page opens Search.
 * On `/search` itself the screen's own listener focuses the field instead.
 */
export function useOpenSearchShortcut(
  target: KeyTarget | null = defaultTarget(),
  getPathname: () => string | null = currentPathname,
): void {
  const router = useRouter();
  useKeyListener(true, target, (event) => {
    if (!isOpenSearchKey(event) || getPathname() === ROUTES.search) return;
    event.preventDefault();
    router.push(ROUTES.search);
  });
}
