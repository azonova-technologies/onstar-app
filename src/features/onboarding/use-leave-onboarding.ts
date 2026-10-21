import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';

import { ROUTES } from '@/constants/routes';
import { markOnboardingSeen } from '@/lib/onboarding-flag';

/**
 * Shared exit for Skip, "Get started" and "I already have an account".
 * Push (not replace) so Sign in's back arrow returns to the slides.
 */
export function useLeaveOnboarding(): () => void {
  const router = useRouter();
  // Blocks a fast double-tap from pushing Sign in twice; re-armed when the user comes back.
  const isLeavingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      isLeavingRef.current = false;
    }, []),
  );

  return useCallback(() => {
    if (isLeavingRef.current) return;
    isLeavingRef.current = true;

    markOnboardingSeen().catch(() => {
      // WHY: a failed write must not block the user; worst case, onboarding shows again next launch.
    });
    router.push(ROUTES.signIn);
  }, [router]);
}
