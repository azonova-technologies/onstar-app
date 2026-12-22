import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { COLLECTION_QUERY_KEY } from '@/constants/genre';
import { HOME_FEED_QUERY_KEY } from '@/constants/home';
import { PROGRESS_REFETCH_REASONS, PROGRESS_RULES, type ProgressSaveReason } from '@/constants/progress';
import { peekWatchProgress, saveWatchProgress } from '@/features/progress/watch-progress';
import { progressToStore, shouldSaveProgress, type LastSave } from '@/features/progress/watch-progress-rules';
import { seriesQueryKey } from '@/features/series/series-detail';

type EpisodeLock = { number: number; isLocked: boolean };

type Position = { episodeNumber: number; positionSeconds: number; durationSeconds: number };

export type WatchProgressSaver = {
  /** The playhead of the episode on screen (every `timeUpdate`). A new episode first saves the old one. */
  report: (episodeNumber: number, positionSeconds: number, durationSeconds: number) => void;
  /** Saves every 5 s while true; going false saves at once (pause). */
  setPlaying: (isPlaying: boolean) => void;
  /** Save now (seek end, episode end, leaving). */
  flush: (reason: ProgressSaveReason) => void;
};

/**
 * 3.2 §1.4: saves this viewer's place in a series every 5 s while playing, and also on pause,
 * seek end, episode change, episode end, screen blur / unmount, app background and (web) a hidden
 * or closing page. Positions live in refs, so reporting never re-renders the player.
 */
export function useWatchProgressSaver(seriesId: string, episodes: readonly EpisodeLock[]): WatchProgressSaver {
  const queryClient = useQueryClient();
  const isFocused = useIsFocused();
  const [isPlaying, setIsPlaying] = useState(false);
  const current = useRef<Position | null>(null);
  const last = useRef<LastSave>(null);
  const context = useRef({ seriesId, episodes, queryClient });

  useEffect(() => {
    context.current = { seriesId, episodes, queryClient };
  });

  const write = useCallback((reason: ProgressSaveReason) => {
    const position = current.current;
    const { seriesId: id, episodes: list, queryClient: client } = context.current;
    if (!position || !id) return;
    if (!shouldSaveProgress(position, peekWatchProgress(id), last.current)) return;
    const previous = last.current;
    last.current = { episodeNumber: position.episodeNumber, positionSeconds: position.positionSeconds };
    const stored = progressToStore({ seriesId: id, ...position }, list);
    const refetchType = PROGRESS_REFETCH_REASONS.includes(reason) ? 'active' : 'none';
    saveWatchProgress(stored, { urgent: reason !== 'interval' }).then(
      () =>
        Promise.all([
          client.invalidateQueries({ queryKey: seriesQueryKey(id), refetchType }),
          client.invalidateQueries({ queryKey: HOME_FEED_QUERY_KEY, refetchType }),
          client.invalidateQueries({ queryKey: [COLLECTION_QUERY_KEY], refetchType }),
        ]),
      () => {
        // Storage rejected the write: nothing was saved, so let a later tick try again.
        if (last.current?.episodeNumber === position.episodeNumber && last.current.positionSeconds === position.positionSeconds) {
          last.current = previous;
        }
      },
    );
  }, []);

  // Every 5 s while playing (the wireframe's rule). Paused → no timer.
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => write('interval'), PROGRESS_RULES.saveIntervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, write]);

  // Leaving the screen (another screen on top, or a tab switch).
  useEffect(() => {
    if (!isFocused) write('leave');
  }, [isFocused, write]);

  // App to background; on web react-native-web reports a hidden tab the same way.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') write('background');
    });
    return () => subscription.remove();
  }, [write]);

  // Web: the page is being hidden or closed (refresh, tab close) — the last chance to save.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') return;
    const onHidden = () => {
      if (document.visibilityState === 'hidden') write('background');
    };
    const onPageHide = () => write('background');
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [write]);

  // Unmount (Back).
  useEffect(() => () => write('leave'), [write]);

  const report = useCallback(
    (episodeNumber: number, positionSeconds: number, durationSeconds: number) => {
      if (current.current && current.current.episodeNumber !== episodeNumber) write('episode');
      current.current = { episodeNumber, positionSeconds, durationSeconds };
    },
    [write],
  );

  const playing = useRef(false);
  const setPlaying = useCallback(
    (next: boolean) => {
      if (playing.current && !next) write('pause');
      playing.current = next;
      setIsPlaying(next);
    },
    [write],
  );

  return { report, setPlaying, flush: write };
}
