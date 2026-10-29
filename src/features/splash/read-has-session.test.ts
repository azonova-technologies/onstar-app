import { readHasSession } from '@/features/splash/resolve-launch-route';
import { supabase } from '@/lib/supabase';

jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: jest.fn() } } }));

const getSession = jest.mocked(supabase.auth.getSession);

describe('readHasSession (6.2-M)', () => {
  it('is true with a stored session and false without one', async () => {
    getSession.mockResolvedValueOnce({ data: { session: { user: { id: 'u1' } } }, error: null } as never);
    await expect(readHasSession()).resolves.toBe(true);
    getSession.mockResolvedValueOnce({ data: { session: null }, error: null } as never);
    await expect(readHasSession()).resolves.toBe(false);
  });

  it('is null when the session cannot be read', async () => {
    getSession.mockResolvedValueOnce({ data: { session: null }, error: new Error('storage') } as never);
    await expect(readHasSession()).resolves.toBeNull();
    getSession.mockRejectedValueOnce(new Error('boom'));
    await expect(readHasSession()).resolves.toBeNull();
  });
});
