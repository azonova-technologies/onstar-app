import { useLocalSearchParams } from 'expo-router';

import { SIGN_IN_FROM_PROFILE } from '@/constants/routes';
import { SignInScreen } from '@/features/sign-in/SignInScreen';

/** `/sign-in?from=profile` is the guest card on Profile (6.1-J); anything else is first launch (1.3). */
export default function SignInRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <SignInScreen origin={from === SIGN_IN_FROM_PROFILE ? 'profile' : 'launch'} />;
}
