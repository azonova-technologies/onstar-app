import { ROUTES } from '@/constants/routes';
import { FALLBACK_LAUNCH_ROUTE, resolveLaunchRoute } from '@/features/splash/resolve-launch-route';

// The launch route reads the stored session (6.2-M); here a guest session is stored.
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { getSession: jest.fn(async () => ({ data: { session: { user: { id: 'u1' } } }, error: null })) } },
}));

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

  it('sends a returning user with a session to home (6.2-M)', async () => {
    await expect(resolveLaunchRoute(async () => true, async () => true)).resolves.toBe(ROUTES.home);
  });

  it('sends a returning user with no session (after Log out) to Sign in (6.2-M)', async () => {
    await expect(resolveLaunchRoute(async () => true, async () => false)).resolves.toBe(ROUTES.signIn);
  });

  it('keeps home when the session cannot be read', async () => {
    await expect(resolveLaunchRoute(async () => true, async () => null)).resolves.toBe(ROUTES.home);
  });

  it('never reads the session on a first launch', async () => {
    const readSession = jest.fn(async () => false);
    await expect(resolveLaunchRoute(async () => false, readSession)).resolves.toBe(ROUTES.onboarding);
    expect(readSession).not.toHaveBeenCalled();
  });
});
