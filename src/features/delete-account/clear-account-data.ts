import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryClient } from '@tanstack/react-query';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useNotificationsStore } from '@/features/notifications/notifications-store';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { useRecentSearchesStore } from '@/features/search/use-recent-searches';
import { useSettingsStore } from '@/features/settings/settings-store';
import { returnToSettings } from '@/features/settings/use-settings';
import { supabase } from '@/lib/supabase';

/** Every app key starts with this (src/constants/storage-keys.ts). */
export const APP_KEY_PREFIX = 'onstar.';
/** Kept after deletion: the person has seen the slides on this device (6.5-L). */
export const KEPT_KEYS: readonly string[] = [STORAGE_KEYS.hasSeenOnboarding];

type PersistedStore = {
  getInitialState: () => object;
  setState: (state: never, replace: true) => void;
  persist: { clearStorage: () => void | Promise<void> };
};

/** The device stores that belong to the account (6.5 audit). Each is reset in memory and on disk. */
const ACCOUNT_STORES = [
  useLikesStore,
  useSavesStore,
  useNotificationsStore,
  useWatchProgressStore,
  useRecentSearchesStore,
  useSettingsStore,
] as unknown as PersistedStore[];

/**
 * After the server deleted the account (6.5-L, Q4, Q5):
 * - signs out on this device (`scope: 'local'`: the tokens are already dead; supabase-js drops the
 *   session even when the server call fails, so a failure here doesn't stop the rest);
 * - resets every account store to its first-run state, in memory and in storage (resetting only the
 *   storage would let the in-memory state write it straight back);
 * - removes any other `onstar.*` key, except the onboarding flag;
 * - clears every query cache and Settings' remembered focus row.
 */
export async function clearAccountData(queryClient: QueryClient): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Not fatal (Q5).
  }

  for (const store of ACCOUNT_STORES) {
    store.setState(store.getInitialState() as never, true);
    try {
      await store.persist.clearStorage();
    } catch {
      // The sweep below tries again.
    }
  }

  try {
    const keys = await AsyncStorage.getAllKeys();
    const leftovers = keys.filter((key) => key.startsWith(APP_KEY_PREFIX) && !KEPT_KEYS.includes(key));
    if (leftovers.length > 0) await AsyncStorage.multiRemove(leftovers);
  } catch {
    // Storage unavailable (private window): nothing stored to clear.
  }

  queryClient.clear();
  returnToSettings(null);
}
