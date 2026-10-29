import type { ROUTES } from '@/constants/routes';

/** Every screen the splash is allowed to hand off to. */
export type LaunchRoute = typeof ROUTES.onboarding | typeof ROUTES.home | typeof ROUTES.signIn;

export type OnboardingFlagReader = () => Promise<boolean>;

/** True / false when the stored session was read; null when it couldn't be (6.2-M). */
export type SessionReader = () => Promise<boolean | null>;
