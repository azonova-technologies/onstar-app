import { useEffect, useState } from 'react';

export type DebouncedState = {
  /** What the field shows, updated on every keystroke. */
  value: string;
  /** `value` once it has stopped changing for `delayMs`. */
  debounced: string;
  /** Typing: the debounced value follows after the delay. */
  setValue: (next: string) => void;
  /** Taps (recent chip, trending row, clear): both values change at once, no delay. */
  setNow: (next: string) => void;
};

/** Text that the screen reads straight away plus a delayed copy for the search (decision C). */
export function useDebouncedState(initial: string, delayMs: number): DebouncedState {
  const [value, setValueState] = useState(initial);
  const [debounced, setDebounced] = useState(initial);

  useEffect(() => {
    if (value === debounced) return;
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, debounced, delayMs]);

  return {
    value,
    debounced,
    setValue: setValueState,
    setNow: (next) => {
      setValueState(next);
      setDebounced(next);
    },
  };
}
