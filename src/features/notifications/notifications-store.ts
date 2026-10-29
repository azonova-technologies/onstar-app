import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { sampleNotifications } from '@/data/mock-notifications';
import { addFound, markAllRead, markRead } from '@/features/notifications/notifications';
import type { NotificationMap, StoredNotification } from '@/types/notifications';

type NotificationsState = {
  /** Every stored notification by id, read or not (5.3-F). */
  items: NotificationMap;
  /** Ids dropped by pruning, so they aren't found again (5.3-R). */
  retiredIds: readonly string[];
  /** Newly found rows from `deriveNotifications`; known ids are ignored. */
  addFound: (found: readonly StoredNotification[], now?: Date) => void;
  markRead: (id: string, now?: Date) => void;
  markAllRead: (now?: Date) => void;
};

/**
 * Notifications on this device until a `notifications` table exists (5.3 §8). Its own key
 * (`onstar.notifications`), new in 5.3, so nothing older needs migrating. First run starts with
 * the sample (5.3-A); anything stored replaces it completely, like the saves store (5.1-N).
 */
export const useNotificationsStore = create<NotificationsState>()(
  persist(
    (set) => ({
      items: sampleNotifications(),
      retiredIds: [],
      addFound: (found, now = new Date()) =>
        set((state) => {
          const next = addFound({ items: state.items, retiredIds: state.retiredIds }, found, now);
          return next.items === state.items && next.retiredIds === state.retiredIds ? state : next;
        }),
      markRead: (id, now = new Date()) =>
        set((state) => {
          const items = markRead(state.items, id, now);
          return items === state.items ? state : { items };
        }),
      markAllRead: (now = new Date()) =>
        set((state) => {
          const items = markAllRead(state.items, now);
          return items === state.items ? state : { items };
        }),
    }),
    {
      name: STORAGE_KEYS.notifications,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ items: state.items, retiredIds: state.retiredIds }),
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as Partial<Pick<NotificationsState, 'items' | 'retiredIds'>>;
        if (!stored.items) return current;
        return { ...current, items: stored.items, retiredIds: stored.retiredIds ?? [] };
      },
    },
  ),
);

/** True once stored rows have been read, so nothing found earlier overwrites them. */
export function notificationsHydrated(): boolean {
  return useNotificationsStore.persist.hasHydrated();
}

export function onNotificationsHydrated(callback: () => void): () => void {
  return useNotificationsStore.persist.onFinishHydration(callback);
}
