import * as AppleAuthentication from 'expo-apple-authentication';

import { APPLE_CANCELLED_CODE } from '@/constants/auth';

/** The system Apple sheet. Null when the viewer closed it. */
export async function requestAppleCredential(
  options?: AppleAuthentication.AppleAuthenticationSignInOptions,
): Promise<AppleAuthentication.AppleAuthenticationCredential | null> {
  try {
    return await AppleAuthentication.signInAsync(options);
  } catch (error) {
    if ((error as { code?: unknown }).code === APPLE_CANCELLED_CODE) return null;
    throw error;
  }
}
