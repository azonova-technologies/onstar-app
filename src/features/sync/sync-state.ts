import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import type { DirtyMap } from '@/features/sync/sync-queue';

type SyncState = {
  /** Whose data the device stores hold (the last user a sync ran for). */
  ownerId: string | null;
  ownerIsAnonymous: boolean;
  /** Changes made here the server has not confirmed yet. Survives a restart: this is the retry queue. */
  dirty: DirtyMap;
  /** Ids the server had at the last sync: a local-only id in here was removed on another device. */
  baseline: { save: string[]; like: string[] };
};

/** Account sync bookkeeping (W3). Reset on log out with the other person-owned stores. */
export const useSyncStore = create<SyncState>()(
  persist(
    (): SyncState => ({ ownerId: null, ownerIsAnonymous: false, dirty: {}, baseline: { save: [], like: [] } }),
    { name: STORAGE_KEYS.accountSync, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
