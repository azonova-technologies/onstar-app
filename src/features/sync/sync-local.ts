import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { USER_DATA_STORES, resetStores } from '@/features/delete-account/reset-device-stores';
import type { LocalPort } from '@/features/sync/sync-engine';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';

/** The device stores as the sync engine sees them. `setState` is used on purpose: it does not notify the engine. */
export const storeLocal: LocalPort = {
  saves: () => {
    const { savedIds, savedMeta } = useSavesStore.getState();
    return { ids: savedIds, meta: savedMeta };
  },
  setSaves: (savedIds, savedMeta) => useSavesStore.setState({ savedIds, savedMeta }),
  likes: () => useLikesStore.getState().likedIds,
  setLikes: (likedIds) => useLikesStore.setState({ likedIds }),
  progress: () => {
    const { records, hidden } = useWatchProgressStore.getState();
    return { records, hidden };
  },
  setProgress: (records, hidden) => useWatchProgressStore.setState({ records, hidden }),
  resetAll: () => resetStores(USER_DATA_STORES),
};
