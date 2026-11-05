import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { supabase } from '../../lib/supabase';

type AuthState = {
  session: Session | null;
  /** False until the first session lookup has finished. */
  ready: boolean;
};

export const useAuthStore = create<AuthState>(() => ({ session: null, ready: false }));

let started = false;

/** Subscribes once to Supabase auth changes (including the Google redirect coming back). */
export function startAuthListener(): void {
  if (started) return;
  started = true;
  supabase.auth.onAuthStateChange((_event, session) => {
    useAuthStore.setState({ session, ready: true });
  });
  void supabase.auth.getSession().then(({ data }) => {
    useAuthStore.setState({ session: data.session, ready: true });
  });
}

export async function signInWithGoogle(): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  return error ? error.message : null;
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' });
}
