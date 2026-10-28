import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { nextRecord } from '@/features/progress/watch-progress-rules';
import type { HistoryHiddenMap, SaveWatchProgressInput, WatchProgressMap } from '@/types/progress';

type WatchProgressState = {
  /** One record per series id. */
  records: WatchProgressMap;
  /**
   * Series removed from History / Continue watching (5.2-E). Added in 5.2: stored data from before
   * has no `hidden`, and persist's shallow merge keeps the `{}` default, so no migration is needed.
   */
  hidden: HistoryHiddenMap;
  /** A save also clears the series' History marker: watching again brings the row back. */
  save: (input: SaveWatchProgressInput, now?: Date) => void;
  hide: (seriesIds: readonly string[], now?: Date) => void;
  unhide: (seriesIds: readonly string[]) => void;
};

const without = (map: HistoryHiddenMap, ids: readonly string[]): HistoryHiddenMap => {
  if (!ids.some((id) => id in map)) return map;
  const next = { ...map };
  for (const id of ids) delete next[id];
  return next;
};

/**
 * Watch progress on this device until the `watch_progress` table exists (3.2 §1.4), shaped like
 * 2.2's likes and 3.1's saves stores. Only `watch-progress.ts` touches it.
 */
export const useWatchProgressStore = create<WatchProgressState>()(
  persist(
    (set) => ({
      records: {},
      hidden: {},
      save: (input, now = new Date()) =>
        set((state) => ({
          records: {
            ...state.records,
            [input.seriesId]: nextRecord(input, state.records[input.seriesId] ?? null, now),
          },
          hidden: without(state.hidden, [input.seriesId]),
        })),
      hide: (seriesIds, now = new Date()) =>
        set((state) => {
          if (seriesIds.length === 0) return state;
          const at = now.toISOString();
          return { hidden: { ...state.hidden, ...Object.fromEntries(seriesIds.map((id) => [id, at])) } };
        }),
      unhide: (seriesIds) => set((state) => ({ hidden: without(state.hidden, seriesIds) })),
    }),
    {
      name: STORAGE_KEYS.watchProgress,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ records: state.records, hidden: state.hidden }),
    },
  ),
);

/** Resolves once the saved records have been read from storage, so a fetch never sees an empty store by accident. */
export function waitForProgressHydration(): Promise<void> {
  const { persist: storage } = useWatchProgressStore;
  if (storage.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = storage.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });
}
