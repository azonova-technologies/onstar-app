import { Navigate, Outlet } from 'react-router-dom';

import { isSupabaseConfigured } from '../../lib/supabase';
import { signOut, useAuthStore } from './auth-store';
import { useIsAdmin } from './use-is-admin';

function Blank() {
  return <div className="min-h-screen bg-white" aria-busy="true" />;
}

function NoAccess({ email }: { email: string | undefined }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white text-black">
      <h1 className="text-2xl font-bold">No access</h1>
      <p className="text-sm text-neutral-600">{email ?? 'This account'} is not on the admin list.</p>
      <button
        type="button"
        onClick={() => void signOut()}
        className="rounded-lg border-2 border-black px-4 py-2 text-sm font-semibold hover:bg-neutral-100"
      >
        Sign out
      </button>
    </main>
  );
}

function CheckFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white text-black">
      <h1 className="text-2xl font-bold">Couldn’t check access</h1>
      <p className="text-sm text-neutral-600">Check your connection.</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          Try again
        </button>
        <button
          type="button"
          onClick={() => void signOut()}
          className="rounded-lg border-2 border-black px-4 py-2 text-sm font-semibold hover:bg-neutral-100"
        >
          Sign out
        </button>
      </div>
    </main>
  );
}

/** No session → /login. Session but not on the admin list → No access. Otherwise the page. */
export function RouteGuard() {
  const { session, ready } = useAuthStore();
  const admin = useIsAdmin(session?.user.id);

  if (!isSupabaseConfigured) return <Navigate to="/login" replace />;
  if (!ready) return <Blank />;
  if (!session) return <Navigate to="/login" replace />;
  if (admin.isPending) return <Blank />;
  if (admin.isError) return <CheckFailed onRetry={() => void admin.refetch()} />;
  if (!admin.data) return <NoAccess email={session.user.email} />;
  return <Outlet />;
}
