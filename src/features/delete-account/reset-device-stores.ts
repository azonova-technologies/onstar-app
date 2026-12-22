import type { QueryClient } from '@tanstack/react-query';

import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useNotificationsStore } from '@/features/notifications/notifications-store';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { useRecentSearchesStore } from '@/features/search/use-recent-searches';
import { useSyncStore } from '@/features/sync/sync-state';
import { useSettingsStore } from '@/features/settings/settings-store';

export type PersistedStore = {
  getInitialState: () => object;
  setState: (state: never, replace: true) => void;
  persist: { clearStorage: () => void | Promise<void> };
};

/** Stores holding the person's own data: lists, likes, history, inbox, searches. */
export const USER_DATA_STORES = [
  useLikesStore,
  useSavesStore,
  useNotificationsStore,
  useWatchProgressStore,
  useRecentSearchesStore,
  // W3: whose data this is and what is still waiting to be sent; must go with the data.
  useSyncStore,
] as unknown as PersistedStore[];

/** Every account store: the user-data ones plus device settings (reset on account deletion only). */
export const ACCOUNT_STORES = [...USER_DATA_STORES, useSettingsStore as unknown as PersistedStore];

/** Resets each store in memory and on disk (resetting only the disk would let memory write it back). */
export async function resetStores(stores: readonly PersistedStore[]): Promise<void> {
  for (const store of stores) {
    store.setState(store.getInitialState() as never, true);
    try {
      await store.persist.clearStorage();
    } catch {
      // Callers sweep the keys afterwards where it matters.
    }
  }
}

/**
 * Log out (W5): the next person on this device must not inherit My List, likes, History, the inbox,
 * recent searches or cached catalogue/profile queries. Device settings stay (6.2-J).
 */
export async function clearUserDataOnLogout(queryClient: QueryClient): Promise<void> {
  await resetStores(USER_DATA_STORES);
  queryClient.clear();
}
