import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef } from 'react';

import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY } from '@/constants/sign-in';
import { signInWithApple } from '@/features/sign-in/apple-auth';
import { continueAsGuest, signInWithGoogle } from '@/features/sign-in/auth-actions';
import { resolvePostSignInRoute } from '@/features/sign-in/resolve-post-sign-in-route';
import type { SignInActions, SignInOrigin } from '@/types/auth';

/**
 * Where Sign in opened from Profile, Settings, Edit profile, Feedback or Delete account returns to
 * when there's nothing to go back to.
 */
export function signInReturnRoute(origin: SignInOrigin) {
  if (origin === 'settings') return ROUTES.settings;
  if (origin === 'editProfile') return ROUTES.editProfile;
  if (origin === 'feedback') return ROUTES.feedback;
  if (origin === 'deleteAccount') return ROUTES.deleteAccount;
  return ROUTES.profile;
}

export function useSignInActions(origin: SignInOrigin = 'launch'): SignInActions {
  const router = useRouter();
  // Mutation state only updates on the next render; this blocks a double-tap inside one frame.
  const isStartingRef = useRef(false);

  // Replace, not push: once signed in, back must not return to Sign in.
  // From Profile (6.1-J) or Settings (6.2-J) the viewer already picked (or skipped) their tastes:
  // straight back to where they came from.
  // From launch, a returning user (profile already has genres) goes to Home; a new one picks tastes.
  const finishSignIn = () => {
    if (origin === 'launch') void resolvePostSignInRoute().then((route) => router.replace(route));
    else if (router.canGoBack()) router.back();
    else router.replace(signInReturnRoute(origin));
  };
  const release = () => {
    isStartingRef.current = false;
  };

  const apple = useMutation({
    mutationFn: signInWithApple,
    onSuccess: (outcome) => {
      if (outcome === 'signed-in') finishSignIn();
    },
    onSettled: release,
  });

  const google = useMutation({
    mutationFn: signInWithGoogle,
    onSuccess: (outcome) => {
      if (outcome === 'signed-in') finishSignIn();
    },
    onSettled: release,
  });

  const guest = useMutation({
    mutationFn: continueAsGuest,
    onSuccess: finishSignIn,
    onSettled: release,
  });

  const isBusy = apple.isPending || google.isPending || guest.isPending;

  const errorMessage = apple.isError
    ? SIGN_IN_COPY.appleError
    : google.isError
      ? SIGN_IN_COPY.googleError
      : guest.isError
        ? SIGN_IN_COPY.guestError
        : null;

  const start = (run: () => void) => {
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    apple.reset();
    google.reset();
    guest.reset();
    run();
  };

  return {
    signInWithApple: () => start(() => apple.mutate()),
    signInWithGoogle: () => start(() => google.mutate()),
    skip: () => start(() => guest.mutate()),
    isApplePending: apple.isPending,
    isGooglePending: google.isPending,
    isGuestPending: guest.isPending,
    isBusy,
    errorMessage,
  };
}
