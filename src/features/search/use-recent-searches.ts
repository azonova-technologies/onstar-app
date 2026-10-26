import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { SEARCH_LIMITS } from '@/constants/search';
import { STORAGE_KEYS } from '@/constants/storage-keys';
import { normaliseSearchText } from '@/features/search/search-catalogue';

/** Trimmed, single-spaced text as the viewer typed it (the chip shows this). */
function displayText(query: string): string {
  return query.trim().replace(/\s+/g, ' ');
}

/**
 * Newest first, no duplicates that differ only in case / accents / symbols, at most `max`
 * (decision D). Searching an existing entry moves it to the front with the new spelling.
 */
export function addRecentSearch(list: readonly string[], query: string, max: number = SEARCH_LIMITS.maxRecent): string[] {
  const text = displayText(query);
  const key = normaliseSearchText(text);
  if (!key) return [...list];
  return [text, ...list.filter((entry) => normaliseSearchText(entry) !== key)].slice(0, max);
}

export function removeRecentSearch(list: readonly string[], query: string): string[] {
  const key = normaliseSearchText(query);
  return list.filter((entry) => normaliseSearchText(entry) !== key);
}

type RecentSearchesState = {
  items: readonly string[];
  add: (query: string) => void;
  remove: (query: string) => void;
  clear: () => void;
};

/**
 * Kept on this device for guests and signed-in viewers alike until it syncs to the profile.
 * Only `useRecentSearches` reads it, so a server-backed version can replace it.
 */
export const useRecentSearchesStore = create<RecentSearchesState>()(
  persist(
    (set) => ({
      items: [],
      add: (query) => set((state) => ({ items: addRecentSearch(state.items, query) })),
      remove: (query) => set((state) => ({ items: removeRecentSearch(state.items, query) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: STORAGE_KEYS.recentSearches,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

export function useRecentSearches() {
  const items = useRecentSearchesStore((state) => state.items);
  const add = useRecentSearchesStore((state) => state.add);
  const remove = useRecentSearchesStore((state) => state.remove);
  const clear = useRecentSearchesStore((state) => state.clear);
  return { items, add, remove, clear };
}
