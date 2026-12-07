import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';

import { isSupabaseConfigured } from '../../lib/supabase';
import { accessDecision, type AdminCheck } from './access-rules';
import { signOut, useAuthStore } from './auth-store';
import { useIsAdmin } from './use-is-admin';

function Blank() {
  return <div className="min-h-screen bg-surface" aria-busy="true" />;
}

function CheckFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface text-ink">
      <h1 className="text-2xl font-bold">Couldn’t check access</h1>
      <p className="text-sm text-neutral-600">Check your connection.</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover"
        >
          Try again
        </button>
        <button
          type="button"
          onClick={() => void signOut()}
          className="rounded-lg border-2 border-line px-4 py-2 text-sm font-semibold hover:bg-neutral-100"
        >
          Sign out
        </button>
      </div>
    </main>
  );
}

/**
 * Every admin page sits behind this. No session → /login. Signed in but not on the `admins` allowlist →
 * the session is ended at once and /login explains why. The database enforces the same allowlist through
 * RLS (`is_admin()`), so this guard is the UX layer, not the only lock.
 */
export function RouteGuard() {
  const { session, ready } = useAuthStore();
  const admin = useIsAdmin(session?.user.id);
  const check: AdminCheck = admin.isPending ? 'pending' : admin.isError ? 'error' : admin.data ? 'admin' : 'not_admin';
  const decision = accessDecision({ configured: isSupabaseConfigured, ready, hasSession: session !== null, check });
  const email = session?.user.email ?? null;

  useEffect(() => {
    if (decision === 'deny') void signOut({ kind: 'no_access', email });
  }, [decision, email]);

  switch (decision) {
    case 'login':
      return <Navigate to="/login" replace />;
    case 'wait':
    case 'deny':
      return <Blank />;
    case 'error':
      return <CheckFailed onRetry={() => void admin.refetch()} />;
    case 'allow':
      return <Outlet />;
  }
}
