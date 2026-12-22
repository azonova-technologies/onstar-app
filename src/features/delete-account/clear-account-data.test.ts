import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { clearAccountData } from '@/features/delete-account/clear-account-data';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useNotificationsStore } from '@/features/notifications/notifications-store';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { useRecentSearchesStore } from '@/features/search/use-recent-searches';
import { useSettingsStore } from '@/features/settings/settings-store';
import { returnToSettings } from '@/features/settings/use-settings';

const mockSignOut = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signOut: (...args: unknown[]) => mockSignOut(...args) } } }));
jest.mock('@/features/settings/use-settings', () => ({ returnToSettings: jest.fn() }));

const ACCOUNT_KEYS = [
  STORAGE_KEYS.likedSeries,
  STORAGE_KEYS.savedSeries,
  STORAGE_KEYS.recentSearches,
  STORAGE_KEYS.watchProgress,
  STORAGE_KEYS.notifications,
  STORAGE_KEYS.settings,
];

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function seed() {
  await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, 'true');
  for (const key of ACCOUNT_KEYS) await AsyncStorage.setItem(key, JSON.stringify({ state: { sample: key }, version: 0 }));
  // A key from some later feature, and someone else's key.
  await AsyncStorage.setItem('onstar.somethingNew', '1');
  await AsyncStorage.setItem('sb-project-auth-token', 'kept-by-us');
}

describe('Clearing the device after deletion (6.5-L, Q4, Q5)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    mockSignOut.mockResolvedValue({ error: null });
  });

  it('signs out on this device only', async () => {
    await clearAccountData(new QueryClient());
    // Exactly one call, and never a global one: other devices of the person (if any) stay signed in.
    expect(mockSignOut.mock.calls).toEqual([[{ scope: 'local' }]]);
  });

  it('removes every onstar.* key except the onboarding flag; leaves other keys alone', async () => {
    await seed();
    await clearAccountData(new QueryClient());
    await flush();

    const keys = await AsyncStorage.getAllKeys();
    expect(keys.filter((key) => key.startsWith('onstar.'))).toEqual([STORAGE_KEYS.hasSeenOnboarding]);
    await expect(AsyncStorage.getItem(STORAGE_KEYS.hasSeenOnboarding)).resolves.toBe('true');
    // The Supabase key is signOut's job (mocked here), not this sweep's.
    await expect(AsyncStorage.getItem('sb-project-auth-token')).resolves.toBe('kept-by-us');
  });

  it('resets every account store in memory to its first-run state', async () => {
    useLikesStore.setState({ likedIds: { 'monsoon-hearts': true } });
    useRecentSearchesStore.setState({ items: ['ceo'] });
    useSettingsStore.setState({ values: { ...useSettingsStore.getState().values, dataSaver: true } });

    await clearAccountData(new QueryClient());

    for (const store of [
      useLikesStore,
      useSavesStore,
      useNotificationsStore,
      useWatchProgressStore,
      useRecentSearchesStore,
      useSettingsStore,
    ]) {
      expect(store.getState()).toEqual(store.getInitialState());
    }
    expect(useSettingsStore.getState().values.dataSaver).toBe(false);
  });

  it('clears every query cache and forgets Settings’ focus row', async () => {
    const client = new QueryClient();
    client.setQueryData(['profile-details', 'u1'], { display_name: 'Priya' });
    client.setQueryData(['home-feed'], { rails: [] });

    await clearAccountData(client);

    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(returnToSettings).toHaveBeenCalledWith(null);
  });

  it('a failed sign-out doesn’t stop the rest (the tokens are already dead)', async () => {
    await seed();
    mockSignOut.mockRejectedValue(new Error('network'));
    await expect(clearAccountData(new QueryClient())).resolves.toBeUndefined();
    await flush();
    await expect(AsyncStorage.getItem(STORAGE_KEYS.settings)).resolves.toBeNull();
  });

  it('an error result from sign-out is ignored too', async () => {
    mockSignOut.mockResolvedValue({ error: new Error('403') });
    await expect(clearAccountData(new QueryClient())).resolves.toBeUndefined();
  });
});
