import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { nextRecord } from '@/features/progress/watch-progress-rules';
import type { SaveWatchProgressInput, WatchProgressMap } from '@/types/progress';

type WatchProgressState = {
  /** One record per series id. */
  records: WatchProgressMap;
  save: (input: SaveWatchProgressInput, now?: Date) => void;
};

/**
 * Watch progress on this device until the `watch_progress` table exists (3.2 §1.4), shaped like
 * 2.2's likes and 3.1's saves stores. Only `watch-progress.ts` touches it.
 */
export const useWatchProgressStore = create<WatchProgressState>()(
  persist(
    (set) => ({
      records: {},
      save: (input, now = new Date()) =>
        set((state) => ({
          records: {
            ...state.records,
            [input.seriesId]: nextRecord(input, state.records[input.seriesId] ?? null, now),
          },
        })),
    }),
    {
      name: STORAGE_KEYS.watchProgress,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ records: state.records }),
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
