import { useEffect, useRef, type RefObject } from 'react';
import { Platform } from 'react-native';

import { playerKeyAction } from '@/features/player/player-controls';
import type { PlayerFocus, PlayerKeyAction } from '@/types/series';

type KeyTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

/** The bits of a DOM element this hook reads (kept small so tests don't need a DOM). */
export type FocusNode = {
  tagName?: string;
  getAttribute?: (name: string) => string | null;
  contains?: (other: unknown) => boolean;
};

type FocusSource = {
  activeElement: FocusNode | null;
  body: FocusNode | null;
};

function defaultTarget(): (KeyTarget & FocusSource) | null {
  return Platform.OS === 'web' && typeof document !== 'undefined'
    ? (document as unknown as KeyTarget & FocusSource)
    : null;
}

const isButton = (node: FocusNode) =>
  node.tagName === 'BUTTON' || node.getAttribute?.('role') === 'button' || node.tagName === 'A';

/** Classifies the focused element for `playerKeyAction` (3.1-I). */
export function focusOf(active: FocusNode | null, body: FocusNode | null, region: FocusNode | null): PlayerFocus {
  if (!active || active === body) return 'body';
  if (region && (active === region || region.contains?.(active))) {
    return active !== region && isButton(active) ? 'playerButton' : 'player';
  }
  return 'outside';
}

/**
 * Desktop web shortcuts (3.1-I): Space, ← / →, ↑ / ↓. Active only while focus is on the body or
 * inside the player region; the default scroll is prevented only for keys the player handles.
 */
export function usePlayerKeyboard(
  enabled: boolean,
  regionRef: RefObject<unknown>,
  onAction: (action: PlayerKeyAction) => void,
  target: (KeyTarget & FocusSource) | null = defaultTarget(),
): void {
  const handler = useRef(onAction);

  useEffect(() => {
    handler.current = onAction;
  });

  useEffect(() => {
    if (!enabled || !target) return;
    const listener = (event: Event) => {
      const keyEvent = event as Event & { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean };
      const focus = focusOf(target.activeElement, target.body, (regionRef.current as FocusNode | null) ?? null);
      const action = playerKeyAction(keyEvent, focus);
      if (!action) return;
      event.preventDefault();
      handler.current(action);
    };
    target.addEventListener('keydown', listener);
    return () => target.removeEventListener('keydown', listener);
  }, [enabled, target, regionRef]);
}
