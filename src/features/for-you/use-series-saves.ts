import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';

type SavesState = {
  /** Series ids this viewer saved to My List. */
  savedIds: Record<string, true>;
  toggle: (seriesId: string) => void;
};

/**
 * Saves live on this device until a My List table exists (3.1-N), like `useLikesStore`.
 * For You's Save, the phone bookmark and desktop My List all go through `useSeriesSave`,
 * so they stay in sync across screens.
 */
export const useSavesStore = create<SavesState>()(
  persist(
    (set) => ({
      savedIds: {},
      toggle: (seriesId) =>
        set((state) => {
          const { [seriesId]: wasSaved, ...rest } = state.savedIds;
          return { savedIds: wasSaved ? rest : { ...rest, [seriesId]: true } };
        }),
    }),
    {
      name: STORAGE_KEYS.savedSeries,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ savedIds: state.savedIds }),
    },
  ),
);

export type SeriesSave = {
  isSaved: boolean;
  toggle: () => void;
};

export function useSeriesSave(seriesId: string): SeriesSave {
  const isSaved = useSavesStore((state) => state.savedIds[seriesId] === true);
  const toggleSave = useSavesStore((state) => state.toggle);
  return { isSaved, toggle: () => toggleSave(seriesId) };
}
