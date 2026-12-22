import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { notifySync } from '@/features/sync/sync-notify';
import type { Series } from '@/types/home';

type LikesState = {
  /** Series ids this viewer liked. */
  likedIds: Record<string, true>;
  like: (seriesId: string) => void;
  toggle: (seriesId: string) => void;
};

/**
 * Likes live on this device as the instant/offline copy; the account sync (src/features/sync, W3)
 * mirrors them to Supabase. The count shown stays the catalogue's like count plus this viewer's own like.
 */
export const useLikesStore = create<LikesState>()(
  persist(
    (set) => ({
      likedIds: {},
      like: (seriesId) => {
        set((state) => ({ likedIds: { ...state.likedIds, [seriesId]: true } }));
        notifySync('like', seriesId);
      },
      toggle: (seriesId) => {
        set((state) => {
          const { [seriesId]: wasLiked, ...rest } = state.likedIds;
          return { likedIds: wasLiked ? rest : { ...rest, [seriesId]: true } };
        });
        notifySync('like', seriesId);
      },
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
