import { create } from 'zustand';

import { supabase } from '@/lib/supabase';
import type { AuthState } from '@/types/auth';

export const useAuthStore = create<AuthState>()((set) => ({
  session: null,
  status: 'restoring',
  setSession: (session) => set({ session, status: 'ready' }),
}));

/**
 * Mirrors Supabase's session into the store. Supabase fires INITIAL_SESSION right after
 * subscribing (restored from storage), then on every sign-in, refresh and sign-out.
 * Returns the unsubscribe function — call once from the root layout.
 */
export function subscribeToAuthChanges(): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    // Keep this callback synchronous: awaiting Supabase calls in here can deadlock its auth lock.
    useAuthStore.getState().setSession(session);
  });

  return () => data.subscription.unsubscribe();
}
