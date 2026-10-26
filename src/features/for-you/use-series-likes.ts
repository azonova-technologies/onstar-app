import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import type { Series } from '@/types/home';

type LikesState = {
  /** Series ids this viewer liked. */
  likedIds: Record<string, true>;
  like: (seriesId: string) => void;
  toggle: (seriesId: string) => void;
};

/**
 * Likes live on this device until a likes table exists. Only `useSeriesLike` reads this store,
 * so a Supabase-backed version can replace it without touching the screen.
 */
export const useLikesStore = create<LikesState>()(
  persist(
    (set) => ({
      likedIds: {},
      like: (seriesId) => set((state) => ({ likedIds: { ...state.likedIds, [seriesId]: true } })),
      toggle: (seriesId) =>
        set((state) => {
          const { [seriesId]: wasLiked, ...rest } = state.likedIds;
          return { likedIds: wasLiked ? rest : { ...rest, [seriesId]: true } };
        }),
    }),
    {
      name: STORAGE_KEYS.likedSeries,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ likedIds: state.likedIds }),
    },
  ),
);

export type SeriesLike = {
  isLiked: boolean;
  /** Everyone's likes plus this viewer's own. */
  count: number;
  /** Heart button: like ↔ unlike. */
  toggle: () => void;
  /** Double tap: only ever likes. */
  like: () => void;
};

export function useSeriesLike(series: Series): SeriesLike {
  const isLiked = useLikesStore((state) => state.likedIds[series.id] === true);
  const toggleLike = useLikesStore((state) => state.toggle);
  const addLike = useLikesStore((state) => state.like);

  return {
    isLiked,
    count: series.likeCount + (isLiked ? 1 : 0),
    toggle: () => toggleLike(series.id),
    like: () => addLike(series.id),
  };
}
