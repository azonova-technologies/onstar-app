import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef } from 'react';

import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY } from '@/constants/sign-in';
import { continueAsGuest, signInWithGoogle } from '@/features/sign-in/auth-actions';
import type { SignInActions } from '@/types/auth';

export function useSignInActions(): SignInActions {
  const router = useRouter();
  // Mutation state only updates on the next render; this blocks a double-tap inside one frame.
  const isStartingRef = useRef(false);

  // Replace, not push: once signed in, back must not return to Sign in.
  const goToTastePicker = () => router.replace(ROUTES.tastePicker);
  const release = () => {
    isStartingRef.current = false;
  };

  const google = useMutation({
    mutationFn: signInWithGoogle,
    onSuccess: (outcome) => {
      if (outcome === 'signed-in') goToTastePicker();
    },
    onSettled: release,
  });

  const guest = useMutation({
    mutationFn: continueAsGuest,
    onSuccess: goToTastePicker,
    onSettled: release,
  });

  const isBusy = google.isPending || guest.isPending;

  const errorMessage = google.isError
    ? SIGN_IN_COPY.googleError
    : guest.isError
      ? SIGN_IN_COPY.guestError
      : null;

  const start = (run: () => void) => {
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    google.reset();
    guest.reset();
    run();
  };

  return {
    signInWithGoogle: () => start(() => google.mutate()),
    skip: () => start(() => guest.mutate()),
    isGooglePending: google.isPending,
    isGuestPending: guest.isPending,
    isBusy,
    errorMessage,
  };
}
