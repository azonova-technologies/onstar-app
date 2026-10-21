import { ROUTES } from '@/constants/routes';
import { FALLBACK_LAUNCH_ROUTE, resolveLaunchRoute } from '@/features/splash/resolve-launch-route';

describe('resolveLaunchRoute', () => {
  it('sends a first launch to onboarding', async () => {
    await expect(resolveLaunchRoute(async () => false)).resolves.toBe(ROUTES.onboarding);
  });

  it('sends a returning user to home', async () => {
    await expect(resolveLaunchRoute(async () => true)).resolves.toBe(ROUTES.home);
  });

  it('uses the fallback route when the reader rejects', async () => {
    await expect(
      resolveLaunchRoute(() => Promise.reject(new Error('boom'))),
    ).resolves.toBe(FALLBACK_LAUNCH_ROUTE);
  });
});
