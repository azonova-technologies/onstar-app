import { AuthError, type Session, type User } from '@supabase/supabase-js';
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
const openAuthSession = jest.mocked(WebBrowser.openAuthSessionAsync);

describe('signInWithGoogle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
