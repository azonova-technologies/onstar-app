import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_FLAG_TRUE, STORAGE_KEYS } from '@/constants/storage-keys';

export async function readHasSeenOnboarding(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(STORAGE_KEYS.hasSeenOnboarding);
    return value === STORAGE_FLAG_TRUE;
  } catch {
    // WHY: unreadable storage is treated as a first launch — showing onboarding twice is harmless, skipping it is not.
    return false;
  }
}

/** Called by the Onboarding feature once the user leaves the slides. */
export async function markOnboardingSeen(): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, STORAGE_FLAG_TRUE);
}
