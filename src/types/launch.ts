import type { ROUTES } from '@/constants/routes';

/** Every screen the splash is allowed to hand off to. */
export type LaunchRoute = typeof ROUTES.onboarding | typeof ROUTES.home;

export type OnboardingFlagReader = () => Promise<boolean>;
