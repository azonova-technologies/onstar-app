import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { tapHaptic } from '@/lib/haptics';
import { STORAGE_KEYS } from '@/constants/storage-keys';
import { MOCK_SAVED_SERIES } from '@/data/mock-my-list';
import { catalogueSource } from '@/lib/catalogue-source';
import type { SavedSeriesMeta } from '@/types/my-list';

type SavedEntries = Readonly<Record<string, SavedSeriesMeta>>;

type SavesState = {
  /** Series ids this viewer saved to My List. */
  savedIds: Record<string, true>;
  /** When each saved id was saved and how many episodes were out then (5.1-A). Same keys as `savedIds`. */
  savedMeta: Record<string, SavedSeriesMeta>;
  /** `releasedEpisodeCount` is what's out now; My List compares it later for "New EPs" (5.1-D). */
  toggle: (seriesId: string, releasedEpisodeCount?: number, now?: Date) => void;
  /** My List Edit → Remove (5.1-H). Returns what was removed, for Undo. */
  removeMany: (seriesIds: readonly string[]) => SavedEntries;
  /** Undo: puts removed entries back with their original save times, so the order is unchanged. */
  restore: (entries: SavedEntries) => void;
  /** Opening a series from My List: the viewer has now seen every released episode listed. */
  markSeen: (seriesId: string, releasedEpisodeCount: number) => void;
};

/** Sample mode only (tests, `EXPO_PUBLIC_CATALOGUE_SOURCE=mock`): the first-run sample list, so every My List status shows (5.1-N). Live starts empty. */
const useSample = catalogueSource() === 'mock';
const SAMPLE_IDS: Record<string, true> = useSample ? Object.fromEntries(Object.keys(MOCK_SAVED_SERIES).map((id) => [id, true as const])) : {};

/** A list stored by an earlier build may still hold the sample entries (same id and sample save time): drop them. */
function withoutSample(ids: Record<string, true>, meta: Record<string, SavedSeriesMeta>) {
  const keep = Object.keys(ids).filter((id) => MOCK_SAVED_SERIES[id]?.savedAt !== meta[id]?.savedAt);
  return {
    savedIds: Object.fromEntries(keep.map((id) => [id, true as const])),
    savedMeta: Object.fromEntries(keep.flatMap((id) => (meta[id] ? [[id, meta[id]]] : []))),
  };
}

/**
 * Saves live on this device until a My List table exists (3.1-N), like `useLikesStore`.
 * For You's Save, the Player rail, the phone bookmark, desktop My List and the My List tab all go
 * through this store, so they stay in sync across screens.
 */
export const useSavesStore = create<SavesState>()(
  persist(
    (set, get) => ({
      savedIds: SAMPLE_IDS,
      savedMeta: useSample ? { ...MOCK_SAVED_SERIES } : {},
      toggle: (seriesId, releasedEpisodeCount, now = new Date()) =>
        set((state) => {
          const { [seriesId]: wasSaved, ...restIds } = state.savedIds;
          const { [seriesId]: _previous, ...restMeta } = state.savedMeta;
          if (wasSaved) return { savedIds: restIds, savedMeta: restMeta };
          const meta: SavedSeriesMeta = { savedAt: now.toISOString() };
          if (releasedEpisodeCount !== undefined) meta.seenReleasedCount = releasedEpisodeCount;
          return { savedIds: { ...restIds, [seriesId]: true }, savedMeta: { ...restMeta, [seriesId]: meta } };
        }),
      removeMany: (seriesIds) => {
        const { savedIds, savedMeta } = get();
        const removed: Record<string, SavedSeriesMeta> = {};
        const nextIds = { ...savedIds };
        const nextMeta = { ...savedMeta };
        for (const id of seriesIds) {
          if (!nextIds[id]) continue;
          removed[id] = savedMeta[id] ?? { savedAt: new Date(0).toISOString() };
          delete nextIds[id];
          delete nextMeta[id];
        }
        set({ savedIds: nextIds, savedMeta: nextMeta });
        return removed;
      },
      restore: (entries) =>
        set((state) => ({
          savedIds: { ...state.savedIds, ...Object.fromEntries(Object.keys(entries).map((id) => [id, true as const])) },
          savedMeta: { ...state.savedMeta, ...entries },
        })),
      markSeen: (seriesId, releasedEpisodeCount) =>
        set((state) => {
          const meta = state.savedMeta[seriesId];
          if (!state.savedIds[seriesId] || meta?.seenReleasedCount === releasedEpisodeCount) return state;
          return {
            savedMeta: {
              ...state.savedMeta,
              [seriesId]: { savedAt: meta?.savedAt ?? new Date(0).toISOString(), seenReleasedCount: releasedEpisodeCount },
            },
          };
        }),
    }),
    {
      name: STORAGE_KEYS.savedSeries,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ savedIds: state.savedIds, savedMeta: state.savedMeta }),
      // A stored list replaces the sample completely; saves from before 5.1 have no meta yet.
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as Partial<Pick<SavesState, 'savedIds' | 'savedMeta'>>;
        if (!stored.savedIds) return current;
        const kept = useSample ? { savedIds: stored.savedIds, savedMeta: stored.savedMeta ?? {} } : withoutSample(stored.savedIds, stored.savedMeta ?? {});
        return { ...current, ...kept };
      },
    },
  ),
);

export type SeriesSave = {
  isSaved: boolean;
  toggle: () => void;
};

/** `releasedEpisodeCount` (optional) is stored with a new save for My List's "New EPs" (5.1-D). */
export function useSeriesSave(seriesId: string, releasedEpisodeCount?: number): SeriesSave {
  const isSaved = useSavesStore((state) => state.savedIds[seriesId] === true);
  const toggleSave = useSavesStore((state) => state.toggle);
  return {
    isSaved,
    toggle: () => {
      tapHaptic();
      toggleSave(seriesId, releasedEpisodeCount);
    },
  };
}
