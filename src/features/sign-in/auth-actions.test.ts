import { AuthError, type OAuthResponse, type Session, type User } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';

import { continueAsGuest, signInWithGoogle } from '@/features/sign-in/auth-actions';
import { supabase } from '@/lib/supabase';

const REDIRECT = 'onstar://auth/callback';
const GOOGLE_URL = 'https://example.supabase.co/auth/v1/authorize?provider=google';

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithOAuth: jest.fn(),
      exchangeCodeForSession: jest.fn(),
      signInAnonymously: jest.fn(),
      getSession: jest.fn(),
      linkIdentity: jest.fn(),
    },
  },
}));
const mockMakeRedirectUri = jest.fn((_options: { scheme?: string; path: string }) => 'onstar://auth/callback');
jest.mock('expo-auth-session', () => ({
  makeRedirectUri: (options: { scheme?: string; path: string }) => mockMakeRedirectUri(options),
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { scheme: 'onstar-staging' } } }));
jest.mock('expo-web-browser', () => ({
  WebBrowserResultType: jest.requireActual<typeof import('expo-web-browser')>('expo-web-browser').WebBrowserResultType,
  openAuthSessionAsync: jest.fn(),
}));

const user: User = { id: 'user-1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-10-21T00:00:00Z' };
const session: Session = { access_token: 'access', refresh_token: 'refresh', expires_in: 3600, token_type: 'bearer', user };

const auth = jest.mocked(supabase.auth);
// `linkIdentity` is overloaded and TypeScript picks the ID-token form; we only use the OAuth one.
const linkIdentity = supabase.auth.linkIdentity as unknown as jest.Mock<Promise<OAuthResponse>>;
const openAuthSession = jest.mocked(WebBrowser.openAuthSessionAsync);

describe('signInWithGoogle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    auth.signInWithOAuth.mockResolvedValue({ data: { provider: 'google', url: GOOGLE_URL }, error: null });
    auth.exchangeCodeForSession.mockResolvedValue({ data: { user, session }, error: null });
  });

  it('opens Google with our redirect and exchanges the returned code', async () => {
    openAuthSession.mockResolvedValue({ type: 'success', url: `${REDIRECT}?code=abc` });

    await expect(signInWithGoogle()).resolves.toBe('signed-in');

    expect(mockMakeRedirectUri).toHaveBeenCalledWith({ scheme: 'onstar-staging', path: 'auth/callback' });
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: REDIRECT, skipBrowserRedirect: true },
    });
    expect(openAuthSession).toHaveBeenCalledWith(GOOGLE_URL, REDIRECT);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
  });

  it.each([WebBrowser.WebBrowserResultType.CANCEL, WebBrowser.WebBrowserResultType.DISMISS])(
    'treats a %s as a cancellation, not an error',
    async (type) => {
      openAuthSession.mockResolvedValue({ type });

      await expect(signInWithGoogle()).resolves.toBe('cancelled');
      expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
    },
  );

  it('throws when Supabase cannot build the Google URL', async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: { provider: 'google', url: null }, error: new AuthError('bad config') });

    await expect(signInWithGoogle()).rejects.toThrow('bad config');
    expect(openAuthSession).not.toHaveBeenCalled();
  });

  it('throws the provider error from the redirect', async () => {
    openAuthSession.mockResolvedValue({ type: 'success', url: `${REDIRECT}?error_description=Access+denied` });

    await expect(signInWithGoogle()).rejects.toThrow('Access denied');
  });

  it('throws when the redirect has no code', async () => {
    openAuthSession.mockResolvedValue({ type: 'success', url: REDIRECT });

    await expect(signInWithGoogle()).rejects.toThrow(/authorization code/);
  });

  it('throws when the code exchange fails', async () => {
    openAuthSession.mockResolvedValue({ type: 'success', url: `${REDIRECT}?code=abc` });
    auth.exchangeCodeForSession.mockResolvedValue({ data: { user: null, session: null }, error: new AuthError('expired') });

    await expect(signInWithGoogle()).rejects.toThrow('expired');
  });
});

describe('signInWithGoogle as a guest', () => {
  const LINK_URL = 'https://accounts.google.com/o/oauth2/auth?state=link';
  const TAKEN = `${REDIRECT}?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`;

  // A new id per test: the module remembers which guest was told their Google account is taken.
  function asGuest(id: string) {
    const guest: Session = { ...session, user: { ...user, id, is_anonymous: true } };
    auth.getSession.mockResolvedValue({ data: { session: guest }, error: null });
  }

  beforeEach(() => {
    jest.resetAllMocks();
    mockMakeRedirectUri.mockReturnValue(REDIRECT);
    linkIdentity.mockResolvedValue({ data: { provider: 'google', url: LINK_URL }, error: null });
    auth.signInWithOAuth.mockResolvedValue({ data: { provider: 'google', url: GOOGLE_URL }, error: null });
    auth.exchangeCodeForSession.mockResolvedValue({ data: { user, session }, error: null });
  });

  it('links Google to the guest account', async () => {
    asGuest('guest-link');
    openAuthSession.mockResolvedValue({ type: 'success', url: `${REDIRECT}?code=abc` });

    await expect(signInWithGoogle()).resolves.toBe('signed-in');

    expect(linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: REDIRECT, skipBrowserRedirect: true },
    });
    expect(openAuthSession).toHaveBeenCalledWith(LINK_URL, REDIRECT);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });

  it('stays a guest when the window is closed', async () => {
    asGuest('guest-cancel');
    openAuthSession.mockResolvedValue({ type: WebBrowser.WebBrowserResultType.CANCEL });

    await expect(signInWithGoogle()).resolves.toBe('cancelled');
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });

  it('signs in normally while manual linking is turned off', async () => {
    asGuest('guest-disabled');
    linkIdentity.mockResolvedValue({
      data: { provider: 'google', url: null },
      error: new AuthError('Manual linking is disabled', 404, 'manual_linking_disabled'),
    });
    openAuthSession.mockResolvedValue({ type: 'success', url: `${REDIRECT}?code=abc` });

    await expect(signInWithGoogle()).resolves.toBe('signed-in');
    expect(openAuthSession).toHaveBeenCalledTimes(1);
    expect(openAuthSession).toHaveBeenCalledWith(GOOGLE_URL, REDIRECT);
  });

  it('signs in to the existing account when the Google account is already registered', async () => {
    asGuest('guest-taken');
    openAuthSession
      .mockResolvedValueOnce({ type: 'success', url: TAKEN })
      .mockResolvedValueOnce({ type: 'success', url: `${REDIRECT}?code=existing` });

    await expect(signInWithGoogle()).resolves.toBe('signed-in');
    expect(openAuthSession).toHaveBeenLastCalledWith(GOOGLE_URL, REDIRECT);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('existing');
  });

  it('signs in to the account that already has this email', async () => {
    asGuest('guest-email');
    openAuthSession
      .mockResolvedValueOnce({ type: 'success', url: `${REDIRECT}?error=invalid_request&error_code=email_exists&error_description=Taken` })
      .mockResolvedValueOnce({ type: 'success', url: `${REDIRECT}?code=existing` });

    await expect(signInWithGoogle()).resolves.toBe('signed-in');
    expect(openAuthSession).toHaveBeenLastCalledWith(GOOGLE_URL, REDIRECT);
  });

  it('opens a blocked link window on the next press without asking for a new URL', async () => {
    asGuest('guest-popup');
    const blocked = Object.assign(new Error('Popup blocked'), { code: 'ERR_WEB_BROWSER_BLOCKED' });
    openAuthSession.mockRejectedValueOnce(blocked).mockRejectedValueOnce(blocked);

    await expect(signInWithGoogle()).rejects.toThrow('Popup blocked');
    await expect(signInWithGoogle()).rejects.toThrow('Popup blocked');
    expect(linkIdentity).toHaveBeenCalledTimes(1);
    expect(openAuthSession).toHaveBeenLastCalledWith(LINK_URL, REDIRECT);

    // The kept URL is used once, so an old one can't stick.
    openAuthSession.mockResolvedValueOnce({ type: WebBrowser.WebBrowserResultType.CANCEL });
    await signInWithGoogle();
    expect(linkIdentity).toHaveBeenCalledTimes(2);
  });

  it('does not sign in over a guest whose session cannot be read', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: new AuthError('refresh failed') });

    await expect(signInWithGoogle()).rejects.toThrow('refresh failed');
    expect(linkIdentity).not.toHaveBeenCalled();
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });

  it('goes straight to sign-in on the next press when the second window was blocked', async () => {
    asGuest('guest-blocked');
    openAuthSession.mockResolvedValueOnce({ type: 'success', url: TAKEN }).mockRejectedValueOnce(new Error('Popup blocked'));
    await expect(signInWithGoogle()).rejects.toThrow('Popup blocked');

    openAuthSession.mockResolvedValueOnce({ type: 'success', url: `${REDIRECT}?code=abc` });
    await expect(signInWithGoogle()).resolves.toBe('signed-in');
    expect(linkIdentity).toHaveBeenCalledTimes(1);

    // Only once: a later press offers to keep the guest's data again.
    openAuthSession.mockResolvedValueOnce({ type: WebBrowser.WebBrowserResultType.CANCEL });
    await signInWithGoogle();
    expect(linkIdentity).toHaveBeenCalledTimes(2);
  });

  it('throws other linking failures instead of leaving the guest account', async () => {
    asGuest('guest-error');
    linkIdentity.mockResolvedValue({ data: { provider: 'google', url: null }, error: new AuthError('offline') });

    await expect(signInWithGoogle()).rejects.toThrow('offline');
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });

  it('throws other errors from the redirect', async () => {
    asGuest('guest-denied');
    openAuthSession.mockResolvedValue({ type: 'success', url: `${REDIRECT}?error_description=Access+denied` });

    await expect(signInWithGoogle()).rejects.toThrow('Access denied');
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });
});

describe('continueAsGuest', () => {
  it('signs in anonymously', async () => {
    auth.signInAnonymously.mockResolvedValue({ data: { user: null, session: null }, error: null });

    await expect(continueAsGuest()).resolves.toBeUndefined();
  });

  it('throws when anonymous sign-in fails', async () => {
    auth.signInAnonymously.mockResolvedValue({ data: { user: null, session: null }, error: new AuthError('disabled') });

    await expect(continueAsGuest()).rejects.toThrow('disabled');
  });
});
