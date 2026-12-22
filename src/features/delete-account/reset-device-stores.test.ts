import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useNotificationsStore } from '@/features/notifications/notifications-store';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { useRecentSearchesStore } from '@/features/search/use-recent-searches';
import { useSettingsStore } from '@/features/settings/settings-store';
import { useSyncStore } from '@/features/sync/sync-state';
import { clearUserDataOnLogout } from '@/features/delete-account/reset-device-stores';

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('Logout clears the previous person’s device data (W5)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('empties saves, likes, progress, notifications and recent searches in memory and on disk', async () => {
    useLikesStore.setState({ likedIds: { a: true } });
    useSavesStore.setState({ savedIds: { a: true } } as never);
    useRecentSearchesStore.setState({ items: ['ceo'] });
    await AsyncStorage.setItem(STORAGE_KEYS.savedSeries, JSON.stringify({ state: { x: 1 }, version: 0 }));
    await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, 'true');

    useSyncStore.setState({ ownerId: 'alice', dirty: { 'like:a': { kind: 'like', seriesId: 'a', rev: 1, notBefore: 0, attempts: 0 } } });

    await clearUserDataOnLogout(new QueryClient());
    await flush();

    expect(useSyncStore.getState().ownerId).toBeNull();
    expect(useSyncStore.getState().dirty).toEqual({});
    for (const store of [useLikesStore, useSavesStore, useNotificationsStore, useWatchProgressStore, useRecentSearchesStore]) {
      expect(store.getState()).toEqual(store.getInitialState());
    }
    await expect(AsyncStorage.getItem(STORAGE_KEYS.savedSeries)).resolves.toBeNull();
    await expect(AsyncStorage.getItem(STORAGE_KEYS.hasSeenOnboarding)).resolves.toBe('true');
  });

  it('keeps device settings, and drops every cached query (home, series, profile)', async () => {
    useSettingsStore.setState({ values: { ...useSettingsStore.getState().values, dataSaver: true } });
    const client = new QueryClient();
    client.setQueryData(['home-feed'], { rails: [] });
    client.setQueryData(['series', 's1'], { id: 's1' });

    await clearUserDataOnLogout(client);

    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(useSettingsStore.getState().values.dataSaver).toBe(true);
  });
});
