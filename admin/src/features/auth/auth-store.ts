import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { queryClient } from '../../lib/query-client';
import { supabase } from '../../lib/supabase';
import { oauthErrorFrom, type SignInNotice } from './access-rules';

type AuthState = {
  session: Session | null;
  /** False until the first session lookup has finished. */
  ready: boolean;
  /** Why the user is on the sign-in page (signed out, no access, Google error). Cleared on the next attempt. */
  notice: SignInNotice | null;
};

export const useAuthStore = create<AuthState>(() => ({ session: null, ready: false, notice: null }));

let started = false;

/** Subscribes once to Supabase auth changes (including the Google redirect coming back). */
export function startAuthListener(): void {
  if (started) return;
  started = true;

  const oauthError = oauthErrorFrom(window.location.search, window.location.hash);
  if (oauthError) {
    useAuthStore.setState({ notice: { kind: 'oauth_error', message: oauthError } });
    // Drop the error params so a reload doesn't show the message again.
    window.history.replaceState(null, '', window.location.pathname);
  }

  supabase.auth.onAuthStateChange((event, session) => {
    // Another tab signed out (or the refresh token was revoked): forget everything this tab loaded.
    if (event === 'SIGNED_OUT') queryClient.clear();
    useAuthStore.setState({ session, ready: true });
  });
  void supabase.auth.getSession().then(({ data }) => {
    useAuthStore.setState({ session: data.session, ready: true });
  });
}

/**
 * `prompt=select_account` makes Google show its account chooser every time, so after signing out
 * nobody is silently signed straight back in with the last account.
 */
export async function signInWithGoogle(): Promise<string | null> {
  useAuthStore.setState({ notice: null });
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } },
  });
  return error ? error.message : null;
}

/**
 * Ends this browser's session: revokes its refresh token on the server, removes it from storage and
 * clears every cached query. The route guard then sends the user to /login, which shows `notice`.
 */
export async function signOut(notice: SignInNotice = { kind: 'signed_out' }): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    // The server call failed (offline) and supabase-js kept the session: drop the stored token ourselves
    // so this browser is signed out regardless.
    for (const key of Object.keys(window.localStorage)) {
      if (/^sb-.+-auth-token/.test(key)) window.localStorage.removeItem(key);
    }
  }
  queryClient.clear();
  useAuthStore.setState({ session: null, notice });
}
