import { makeRedirectUri } from 'expo-auth-session';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';

import { AUTH_CALLBACK_PATH, OAUTH_PROVIDER } from '@/constants/auth';
import { parseOAuthRedirect } from '@/lib/oauth-redirect';
import { supabase } from '@/lib/supabase';
import type { GoogleSignInOutcome } from '@/types/auth';

/**
 * Google OAuth via Supabase (PKCE):
 * 1. Supabase builds the Google URL and stores a code verifier (no navigation yet).
 * 2. We open it in an auth session (in-app browser on native, popup on web).
 * 3. Google → Supabase → our callback URL with `?code=`; we trade the code for a session.
 * The resulting SIGNED_IN event updates the auth store via subscribeToAuthChanges.
 */
export async function signInWithGoogle(): Promise<GoogleSignInOutcome> {
  // onstar://auth/callback (dev/prod build) · exp://<host>/--/auth/callback (Expo Go) · <origin>/auth/callback (web)
  // Named explicitly so each app variant returns to itself (onstar, onstar-staging, onstar-dev).
  const scheme = [Constants.expoConfig?.scheme].flat()[0];
  const redirectTo = makeRedirectUri({ scheme, path: AUTH_CALLBACK_PATH });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: OAUTH_PROVIDER,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return 'cancelled';

  const { code, error: providerError } = parseOAuthRedirect(result.url);
  if (providerError) throw new Error(providerError);
  if (!code) throw new Error('OAuth redirect did not include an authorization code.');

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;

  return 'signed-in';
}

export async function continueAsGuest(): Promise<void> {
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}
