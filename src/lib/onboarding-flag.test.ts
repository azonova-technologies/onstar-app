import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_FLAG_TRUE, STORAGE_KEYS } from '@/constants/storage-keys';
import { markOnboardingSeen, readHasSeenOnboarding } from '@/lib/onboarding-flag';

describe('onboarding flag', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    await AsyncStorage.clear();
  });

  it('is false on a fresh install', async () => {
    await expect(readHasSeenOnboarding()).resolves.toBe(false);
  });

  it('is true after markOnboardingSeen', async () => {
    await markOnboardingSeen();
    await expect(AsyncStorage.getItem(STORAGE_KEYS.hasSeenOnboarding)).resolves.toBe(STORAGE_FLAG_TRUE);
    await expect(readHasSeenOnboarding()).resolves.toBe(true);
  });

  it('treats an unexpected stored value as not seen', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, 'yes');
    await expect(readHasSeenOnboarding()).resolves.toBe(false);
  });

  it('falls back to not seen when storage throws', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('storage unavailable'));
    await expect(readHasSeenOnboarding()).resolves.toBe(false);
  });
});
