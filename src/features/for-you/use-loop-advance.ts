import { useEffect, useRef } from 'react';

/** An episode that has played this many times in a row moves the feed on (R14). */
export const LOOPS_BEFORE_ADVANCE = 5;

/** Progress jumping from near the end back to near the start means the episode played through once and looped. */
export function isLoopWrap(previous: number, current: number): boolean {
  return previous >= 0.8 && current <= 0.2;
}

type Options = {
  /** Identifies the playing episode; the count starts over when it changes. */
  episodeKey: string | null;
  /** 0 to 1, as reported by the video. */
  progress: number;
  /** False while paused, hidden or on another tab: nothing counts. */
  enabled: boolean;
  onAdvance: () => void;
};

/** Counts completed plays of the active card and calls `onAdvance` after the 5th. */
export function useLoopAdvance({ episodeKey, progress, enabled, onAdvance }: Options): void {
  const previous = useRef(0);
  const plays = useRef(0);
  const lastKey = useRef(episodeKey);

  useEffect(() => {
    if (lastKey.current !== episodeKey) {
      lastKey.current = episodeKey;
      previous.current = 0;
      plays.current = 0;
    }
    if (!enabled) return;
    if (isLoopWrap(previous.current, progress)) {
      plays.current += 1;
      if (plays.current >= LOOPS_BEFORE_ADVANCE) {
        plays.current = 0;
        onAdvance();
      }
    }
    previous.current = progress;
  }, [episodeKey, progress, enabled, onAdvance]);
}
