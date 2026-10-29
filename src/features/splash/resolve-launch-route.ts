import { ROUTES } from '@/constants/routes';
import { readHasSeenOnboarding } from '@/lib/onboarding-flag';
import { supabase } from '@/lib/supabase';
import type { LaunchRoute, OnboardingFlagReader, SessionReader } from '@/types/launch';

export const FALLBACK_LAUNCH_ROUTE: LaunchRoute = ROUTES.onboarding;

/** True / false once the stored Supabase session is read; null when it can't be read. */
export async function readHasSession(): Promise<boolean | null> {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    return data.session !== null;
  } catch {
    return null;
  }
}

/**
 * First launch → Onboarding. Returning with a session (Google or guest) → Home. Returning after
 * Log out, with no session → Sign in (6.2-M, 1.3 §10 item 1). A session that can't be read keeps Home.
 */
export async function resolveLaunchRoute(
  readFlag: OnboardingFlagReader = readHasSeenOnboarding,
  readSession: SessionReader = readHasSession,
): Promise<LaunchRoute> {
  try {
    const hasSeenOnboarding = await readFlag();
    if (!hasSeenOnboarding) return ROUTES.onboarding;
    const hasSession = await readSession();
    return hasSession === false ? ROUTES.signIn : ROUTES.home;
  } catch {
    return FALLBACK_LAUNCH_ROUTE;
  }
}
