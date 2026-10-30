import { useLocalSearchParams } from 'expo-router';

import {
  SIGN_IN_FROM_EDIT_PROFILE,
  SIGN_IN_FROM_FEEDBACK,
  SIGN_IN_FROM_PROFILE,
  SIGN_IN_FROM_SETTINGS,
} from '@/constants/routes';
import { SignInScreen } from '@/features/sign-in/SignInScreen';

/**
 * `/sign-in?from=profile` is the guest card on Profile (6.1-J), `?from=settings` the guest Sign in row
 * on Settings (6.2-J), `?from=edit-profile` the guest card on Edit profile (6.3-G), `?from=feedback` the guest
 * card on Feedback (6.4-H); anything else is first launch (1.3).
 */
export default function SignInRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const origin =
    from === SIGN_IN_FROM_PROFILE
      ? 'profile'
      : from === SIGN_IN_FROM_SETTINGS
        ? 'settings'
        : from === SIGN_IN_FROM_EDIT_PROFILE
          ? 'editProfile'
          : from === SIGN_IN_FROM_FEEDBACK
            ? 'feedback'
            : 'launch';
  return <SignInScreen origin={origin} />;
}
