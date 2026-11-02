import { useLocalSearchParams } from 'expo-router';

import {
  SIGN_IN_FROM_DELETE_ACCOUNT,
  SIGN_IN_FROM_EDIT_PROFILE,
  SIGN_IN_FROM_FEEDBACK,
  SIGN_IN_FROM_PROFILE,
  SIGN_IN_FROM_SETTINGS,
} from '@/constants/routes';
import { SignInScreen } from '@/features/sign-in/SignInScreen';
import type { SignInOrigin } from '@/types/auth';

const ORIGINS: Record<string, SignInOrigin> = {
  [SIGN_IN_FROM_PROFILE]: 'profile',
  [SIGN_IN_FROM_SETTINGS]: 'settings',
  [SIGN_IN_FROM_EDIT_PROFILE]: 'editProfile',
  [SIGN_IN_FROM_FEEDBACK]: 'feedback',
  [SIGN_IN_FROM_DELETE_ACCOUNT]: 'deleteAccount',
};

/**
 * `/sign-in?from=profile` is the guest card on Profile (6.1-J), `?from=settings` the guest Sign in row
 * on Settings (6.2-J), `?from=edit-profile` the guest card on Edit profile (6.3-G), `?from=feedback` the guest
 * card on Feedback (6.4-H), `?from=delete-account` Delete account's guest card and "session expired"
 * (6.5-G); anything else is first launch (1.3).
 */
export default function SignInRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const origin = (from && Object.prototype.hasOwnProperty.call(ORIGINS, from) ? ORIGINS[from] : undefined) ?? 'launch';
  return <SignInScreen origin={origin} />;
}
