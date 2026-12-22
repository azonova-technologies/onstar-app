import { makeRedirectUri } from 'expo-auth-session';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';

import { AUTH_CALLBACK_PATH, LINK_ERROR_CODES, OAUTH_PROVIDER, POPUP_BLOCKED_CODE } from '@/constants/auth';
import { parseOAuthRedirect } from '@/lib/oauth-redirect';
import { supabase } from '@/lib/supabase';
import type { SignInOutcome } from '@/types/auth';

class OAuthRedirectError extends Error {
  constructor(
    message: string,
    readonly code: string | null,
  ) {
    super(message);
  }
}

/** Opens the Google URL in an auth session and trades the returned `?code=` for a session. */
async function completeInBrowser(url: string, redirectTo: string): Promise<SignInOutcome> {
  const result = await WebBrowser.openAuthSessionAsync(url, redirectTo);
  if (result.type !== 'success') return 'cancelled';

  const { code, error: providerError, errorCode } = parseOAuthRedirect(result.url);
  if (providerError) throw new OAuthRedirectError(providerError, errorCode);
  if (!code) throw new Error('OAuth redirect did not include an authorization code.');

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;

  return 'signed-in';
}

/** The guest whose next press skips linking, because Google just reported the account as taken. */
let skipLinkingFor: string | null = null;

/** A link URL whose window the browser blocked; the next press opens it without waiting. */
let blockedLink: { guestId: string; url: string } | null = null;

function isAccountTaken(failure: unknown): boolean {
  if (!(failure instanceof OAuthRedirectError)) return false;
  return failure.code === LINK_ERROR_CODES.identityTaken || failure.code === LINK_ERROR_CODES.emailTaken;
}

/** Null when the server has manual linking turned off. */
async function requestLinkUrl(redirectTo: string): Promise<string | null> {
  const { data, error } = await supabase.auth.linkIdentity({
    provider: OAUTH_PROVIDER,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (!error) return data.url;
  if (error.code === LINK_ERROR_CODES.linkingDisabled) return null;
  throw error;
}

/**
 * Adds Google to the guest account, which keeps its user id and so everything saved under it.
 * Null when this Google account can't be added and the viewer should sign in to it instead.
 */
async function linkGoogleToGuest(guestId: string, redirectTo: string): Promise<SignInOutcome | null> {
  const waiting = blockedLink?.guestId === guestId ? blockedLink.url : null;
  blockedLink = null;
  const url = waiting ?? (await requestLinkUrl(redirectTo));
  if (!url) return null;

  try {
    return await completeInBrowser(url, redirectTo);
  } catch (failure) {
    // WHY kept: asking Supabase for the URL takes a network request, after which a strict browser
    // blocks the window. Opening the same URL on the next press avoids that wait. Used once.
    if (!waiting && (failure as { code?: unknown }).code === POPUP_BLOCKED_CODE) blockedLink = { guestId, url };
    if (!isAccountTaken(failure)) throw failure;
    // WHY remembered: on web the browser may block the second window opened right after this. The
    // next press then has to go straight to sign-in, or it would end here again every time.
    skipLinkingFor = guestId;
    return null;
  }
}

/**
 * Google OAuth via Supabase (PKCE):
 * 1. Supabase builds the Google URL and stores a code verifier (no navigation yet).
 * 2. We open it in an auth session (in-app browser on native, popup on web).
 * 3. Google → Supabase → our callback URL with `?code=`; we trade the code for a session.
 * The resulting SIGNED_IN event updates the auth store via subscribeToAuthChanges.
 *
 * A guest links Google to their account so their data carries over. If that Google account is
 * already registered they sign in to it instead; the guest's My List, likes and progress on this device are
 * then merged into that account by the account sync (src/features/sync), not by this function.
 */
export async function signInWithGoogle(): Promise<SignInOutcome> {
  // onstar://auth/callback (dev/prod build) · exp://<host>/--/auth/callback (Expo Go) · <origin>/auth/callback (web)
  // Named explicitly so each app variant returns to itself (onstar, onstar-staging, onstar-dev).
  const scheme = [Constants.expoConfig?.scheme].flat()[0];
  const redirectTo = makeRedirectUri({ scheme, path: AUTH_CALLBACK_PATH });

  const { data: current, error: sessionError } = await supabase.auth.getSession();
  // Without the session we can't tell a guest apart, and a plain sign-in would leave their data behind.
  if (sessionError) throw sessionError;
  const user = current.session?.user;
  if (user?.is_anonymous) {
    if (skipLinkingFor === user.id) {
      skipLinkingFor = null;
    } else {
      const outcome = await linkGoogleToGuest(user.id, redirectTo);
      if (outcome) return outcome;
    }
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: OAUTH_PROVIDER,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  return completeInBrowser(data.url, redirectTo);
}

export async function continueAsGuest(): Promise<void> {
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}
