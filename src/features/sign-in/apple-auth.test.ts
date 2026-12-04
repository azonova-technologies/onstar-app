import { AuthError, type AuthTokenResponse, type Session, type User } from '@supabase/supabase-js';

import { signInWithApple } from '@/features/sign-in/apple-auth';
import { supabase } from '@/lib/supabase';
import { signInAsync } from '@/test-support/expo-apple-authentication-mock';

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn(), linkIdentity: jest.fn(), signInWithIdToken: jest.fn(), updateUser: jest.fn() },
  },
}));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  randomUUID: () => 'raw-nonce',
  digestStringAsync: async (_algorithm: string, value: string) => `sha256(${value})`,
}));

const auth = jest.mocked(supabase.auth);
// `linkIdentity` is overloaded; Apple uses the ID-token form.
const linkIdentity = supabase.auth.linkIdentity as unknown as jest.Mock<Promise<AuthTokenResponse>>;

const user: User = { id: 'user-1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-12-04T00:00:00Z' };
const session: Session = { access_token: 'a', refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user };
const ok: AuthTokenResponse = { data: { user, session }, error: null };
const refused = (code?: string): AuthTokenResponse => ({
  data: { user: null, session: null },
  error: new AuthError(code ?? 'offline', 422, code),
});
const CREDENTIALS = { provider: 'apple', token: 'identity-token', nonce: 'raw-nonce' };

function asGuest() {
  auth.getSession.mockResolvedValue({ data: { session: { ...session, user: { ...user, is_anonymous: true } } }, error: null });
}

describe('signInWithApple', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    signInAsync.mockResolvedValue({ identityToken: 'identity-token', authorizationCode: 'code', fullName: null });
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    auth.signInWithIdToken.mockResolvedValue(ok);
    linkIdentity.mockResolvedValue(ok);
    auth.updateUser.mockResolvedValue({ data: { user }, error: null });
  });

  it('gives Apple the hashed nonce and Supabase the original', async () => {
    await expect(signInWithApple()).resolves.toBe('signed-in');

    expect(signInAsync).toHaveBeenCalledWith({ requestedScopes: [0, 1], nonce: 'sha256(raw-nonce)' });
    expect(auth.signInWithIdToken).toHaveBeenCalledWith(CREDENTIALS);
    expect(linkIdentity).not.toHaveBeenCalled();
  });

  it('treats a closed sheet as a cancellation', async () => {
    signInAsync.mockRejectedValue(Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }));

    await expect(signInWithApple()).resolves.toBe('cancelled');
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it('throws other sheet failures and a missing token', async () => {
    signInAsync.mockRejectedValueOnce(new Error('sheet failed'));
    await expect(signInWithApple()).rejects.toThrow('sheet failed');

    signInAsync.mockResolvedValueOnce({ identityToken: null, authorizationCode: null, fullName: null });
    await expect(signInWithApple()).rejects.toThrow('identity token');
  });

  it('links Apple to a guest, keeping their account', async () => {
    asGuest();

    await expect(signInWithApple()).resolves.toBe('signed-in');
    expect(linkIdentity).toHaveBeenCalledWith(CREDENTIALS);
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it.each(['manual_linking_disabled', 'identity_already_exists', 'email_exists'])(
    'signs in normally when linking answers %s',
    async (code) => {
      asGuest();
      linkIdentity.mockResolvedValue(refused(code));

      await expect(signInWithApple()).resolves.toBe('signed-in');
      expect(auth.signInWithIdToken).toHaveBeenCalledWith(CREDENTIALS);
    },
  );

  it('keeps the guest account on any other linking failure', async () => {
    asGuest();
    linkIdentity.mockResolvedValue(refused());

    await expect(signInWithApple()).rejects.toThrow('offline');
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it('does not sign in over a session that cannot be read', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: new AuthError('refresh failed') });

    await expect(signInWithApple()).rejects.toThrow('refresh failed');
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it('saves the name Apple sends the first time, even if saving fails', async () => {
    signInAsync.mockResolvedValue({
      identityToken: 'identity-token',
      authorizationCode: 'code',
      fullName: { givenName: 'Priya', familyName: 'Sharma' },
    });
    auth.updateUser.mockRejectedValue(new Error('offline'));

    await expect(signInWithApple()).resolves.toBe('signed-in');
    expect(auth.updateUser).toHaveBeenCalledWith({ data: { full_name: 'Priya Sharma' } });
  });

  it('never replaces a name the account already has', async () => {
    signInAsync.mockResolvedValue({ identityToken: 'identity-token', authorizationCode: 'code', fullName: { givenName: 'New' } });
    auth.signInWithIdToken.mockResolvedValue({ data: { user: { ...user, user_metadata: { name: 'Old' } }, session }, error: null });

    await signInWithApple();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});
