import { ROUTES } from '@/constants/routes';
import { readHasSeenOnboarding } from '@/lib/onboarding-flag';
import type { LaunchRoute, OnboardingFlagReader } from '@/types/launch';

export const FALLBACK_LAUNCH_ROUTE: LaunchRoute = ROUTES.onboarding;

// NOTE: the Auth feature extends this with supabase.auth.getSession() (PRD runtime flow 1).
// The splash only depends on the returned route, so that change stays inside this file.
export async function resolveLaunchRoute(
  readFlag: OnboardingFlagReader = readHasSeenOnboarding,
): Promise<LaunchRoute> {
  try {
    const hasSeenOnboarding = await readFlag();
    return hasSeenOnboarding ? ROUTES.home : ROUTES.onboarding;
  } catch {
    return FALLBACK_LAUNCH_ROUTE;
  }
}
