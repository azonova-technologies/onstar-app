import { useEffect, useRef, useState, type RefObject } from 'react';
import { Platform, type Text, type View } from 'react-native';

import { UP_NEXT_COPY, UP_NEXT_TIMING } from '@/constants/player';
import {
  cancelUpNext,
  tickUpNext,
  UP_NEXT_NONE,
  upNextAfterEnd,
  upNextAnnouncement,
  upNextDue,
  upNextKeyAction,
  upNextShortcutsOn,
  type UpNextState,
} from '@/features/player/up-next';
import { focusOf, type FocusNode } from '@/features/player/use-player-keyboard';
import { focusWhenReady } from '@/lib/move-focus';
import type { SeriesEpisode } from '@/types/series';

type KeyTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'> & {
  activeElement: FocusNode | null;
  body: FocusNode | null;
};

const IS_WEB = Platform.OS === 'web';

type UseUpNextOptions = {
  episodes: readonly SeriesEpisode[];
  /** The episode on screen. Up next belongs to it: any move to another episode clears it. */
  active: number;
  autoplayNext: boolean;
  /** VoiceOver / TalkBack on: the card waits for Play now (3.5-G). */
  screenReader: boolean;
  /** A sheet, dialog or menu is open over the player (3.5-F): the countdown holds. */
  modalOpen: boolean;
  /** Screen shown and app in the foreground; false holds the countdown (3.5-F). */
  isVisible: boolean;
  /** The screen itself is focused (not covered by another route). Leaving it cancels (3.5-F). */
  isFocused: boolean;
  /** The player region, for "is focus inside the player" on web (Enter, 3.5-I). */
  regionRef: RefObject<unknown>;
  /** Where focus goes when a button in the overlay closed it (3.5-H). */
  afterCloseFocusRef: RefObject<unknown>;
  announce: (message: string) => void;
  /** Play this (open) episode now: the swipe path on phones, the URL + play request on desktop. */
  onPlay: (episode: number) => void;
  /** The next episode is locked: 3.2's Unlock sheet / dialog (3.5-A). */
  onUnlock: (episode: number) => void;
  /** Start the finished episode again from 0 (Watch again, Space). */
  onReplay: () => void;
  keyTarget?: KeyTarget | null;
};

function defaultKeyTarget(): KeyTarget | null {
  return IS_WEB && typeof document !== 'undefined' ? (document as unknown as KeyTarget) : null;
}

/**
 * Up next for one player (3.5): what shows after an episode ends, the 5 s countdown and when it
 * holds, Play now / Cancel / Watch again, the one announcement, focus, and Enter / Escape on web.
 * Pure rules live in `up-next.ts`.
 */
export function useUpNext(options: UseUpNextOptions) {
  const { active, isVisible, modalOpen, isFocused } = options;
  const [entry, setEntry] = useState<{ ended: number; state: UpNextState }>({ ended: 0, state: UP_NEXT_NONE });
  const [focusInside, setFocusInside] = useState(false);
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  const playNowRef = useRef<View | null>(null);
  const nextRef = useRef<View | null>(null);
  const headingRef = useRef<Text | null>(null);

  // Up next belongs to the episode that ended; swiping, keys or the sheet moving on clears it.
  const state = entry.ended === active ? entry.state : UP_NEXT_NONE;
  const paused = !isVisible || modalOpen || focusInside;
  const clear = () => setEntry({ ended: 0, state: UP_NEXT_NONE });

  // The countdown: one step a second while it runs and nothing holds it.
  // At 0, the next episode plays through the caller's normal path.
  const running = state.kind === 'upNext' && state.counting && state.remaining > 0 && !paused;
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const next = tickUpNext(stateRef.current);
      stateRef.current = next;
      const due = upNextDue(next);
      if (due === null) {
        setEntry((previous) => ({ ...previous, state: next }));
        return;
      }
      // Due once: stop this interval now. Waiting for React to clear it is not enough: the render of the
      // previous tick can still commit and put its older state back in stateRef (the sync effect above),
      // so a late tick would count down to 0 again and play the episode twice.
      clearInterval(timer);
      stateRef.current = UP_NEXT_NONE;
      setEntry({ ended: 0, state: UP_NEXT_NONE });
      latest.current.onPlay(due);
    }, UP_NEXT_TIMING.tickMs);
    return () => clearInterval(timer);
  }, [running]);

  // Leaving the screen mid-countdown drops it; coming back shows Watch again / Next (3.5-F).
  const [wasFocused, setWasFocused] = useState(isFocused);
  if (isFocused !== wasFocused) {
    setWasFocused(isFocused);
    if (!isFocused) setEntry((previous) => ({ ...previous, state: cancelUpNext(previous.state) }));
  }

  // Focus on the card holds the countdown and says so once (3.5-G).
  const onFocusWithinChange = (inside: boolean) => {
    setFocusInside(inside);
    if (inside && state.kind === 'upNext' && state.counting) latest.current.announce(UP_NEXT_COPY.pausedAnnouncement);
  };

  const focusAfterClose = () => {
    if (focusInside) focusWhenReady(latest.current.afterCloseFocusRef);
    setFocusInside(false);
  };

  /** The player's `onEnded`. Returns false: the finished episode stays on its last frame. */
  const episodeEnded = (ended: number) => {
    const { episodes, autoplayNext, screenReader } = latest.current;
    const result = upNextAfterEnd(episodes, ended, { autoplayNext, screenReader });
    setEntry({ ended, state: result.state });
    if (result.unlock !== null) latest.current.onUnlock(result.unlock);
    if (result.state.kind === 'upNext') {
      latest.current.announce(upNextAnnouncement(result.state));
      if (screenReader) focusWhenReady(playNowRef);
    }
    if (result.state.kind === 'finished') focusWhenReady(headingRef);
    return false;
  };

  const playNow = () => {
    if (state.kind !== 'upNext' && state.kind !== 'cancelled') return;
    focusAfterClose();
    clear();
    latest.current.onPlay(state.episode);
  };

  const cancel = () => {
    if (state.kind !== 'upNext') return;
    setEntry((previous) => ({ ...previous, state: cancelUpNext(previous.state) }));
    // The Cancel button goes away: Next takes focus. Escape from the page leaves focus alone.
    if (focusInside) focusWhenReady(nextRef);
  };

  const replay = () => {
    if (state.kind === 'none') return;
    focusAfterClose();
    clear();
    latest.current.onReplay();
  };

  // Web: Enter → Play now, Escape → Cancel, under the player shortcut rule (3.5-I).
  const keysOn = upNextShortcutsOn({ isWeb: IS_WEB, isVisible, modalOpen, state });
  const keyTarget = options.keyTarget === undefined ? defaultKeyTarget() : options.keyTarget;
  const keyHandlers = useRef({ playNow, cancel });
  useEffect(() => {
    keyHandlers.current = { playNow, cancel };
  });
  useEffect(() => {
    if (!keysOn || !keyTarget) return;
    const listener = (event: Event) => {
      const keyEvent = event as Event & { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean };
      const region = (latest.current.regionRef.current as FocusNode | null) ?? null;
      const action = upNextKeyAction(keyEvent, focusOf(keyTarget.activeElement, keyTarget.body, region));
      if (!action) return;
      event.preventDefault();
      if (action === 'playNow') keyHandlers.current.playNow();
      else keyHandlers.current.cancel();
    };
    keyTarget.addEventListener('keydown', listener);
    return () => keyTarget.removeEventListener('keydown', listener);
  }, [keysOn, keyTarget]);

  return { state, paused, playNowRef, nextRef, headingRef, episodeEnded, playNow, cancel, replay, onFocusWithinChange };
}
