import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

import { SERIES_TIMING } from '@/constants/series';

export type Toast = {
  /** What `ComingSoonToast` shows and the live region reads; '' when nothing is up. */
  message: string;
  /** Bumps on every `show`, so the live region re-reads a repeated message. */
  id: number;
  /** True for `announce`: read by screen readers, no visible bubble. */
  silent?: boolean;
  /** Shows `message` for 3 s (3.1-E). Showing the same message again restarts the timer and re-announces it. */
  show: (message: string) => void;
  /** Screen readers only (live region + iOS announce), e.g. "Episode 13 of 60" (3.2 §2). */
  announce: (message: string) => void;
};

export function useToast(durationMs: number = SERIES_TIMING.toastMs): Toast {
  const [state, setState] = useState({ message: '', id: 0, silent: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const present = useCallback(
    (message: string, silent: boolean) => {
      setState((previous) => ({ message, id: previous.id + 1, silent }));
      // Android reads the live region; iOS VoiceOver needs a direct announcement.
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setState((previous) => ({ ...previous, message: '' })), durationMs);
    },
    [durationMs],
  );
  const show = useCallback((message: string) => present(message, false), [present]);
  const announce = useCallback((message: string) => present(message, true), [present]);

  return { message: state.message, id: state.id, silent: state.silent, show, announce };
}
