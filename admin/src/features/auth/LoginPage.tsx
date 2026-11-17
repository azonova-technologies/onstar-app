import { useState } from 'react';
import { Navigate } from 'react-router-dom';

import { isSupabaseConfigured } from '../../lib/supabase';
import { noticeText } from './access-rules';
import { signInWithGoogle, useAuthStore } from './auth-store';

export function LoginPage() {
  const { session, ready, notice } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Signed in already: the guard decides whether this account may enter.
  if (ready && session) return <Navigate to="/" replace />;

  const onClick = async () => {
    setBusy(true);
    setError(null);
    const message = await signInWithGoogle();
    if (message) {
      setError(message);
      setBusy(false);
    }
  };

  const isProblem = notice !== null && notice.kind !== 'signed_out';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-white px-4 text-black">
      <div className="flex items-center gap-2">
        <span className="text-2xl text-black">★</span>
        <span className="text-xl font-extrabold">OnStar Admin</span>
      </div>
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-lg font-bold">Sign in</h1>
        <p className="text-sm text-neutral-600">Only staff on the admin list can use this site.</p>
      </div>
      {notice ? (
        <p
          role={isProblem ? 'alert' : 'status'}
          className={`max-w-sm rounded-lg border-2 p-3 text-center text-sm ${
            isProblem ? 'border-red-700 text-red-800' : 'border-black bg-neutral-50 text-neutral-800'
          }`}
        >
          {noticeText(notice)}
        </p>
      ) : null}
      {!isSupabaseConfigured ? (
        <p role="alert" className="max-w-sm rounded-lg border-2 border-red-700 p-3 text-center text-sm text-red-700">
          Missing Supabase settings. Copy <code>.env.example</code> to <code>.env.local</code> and fill it in.
        </p>
      ) : null}
      <button
        type="button"
        disabled={busy || !isSupabaseConfigured || !ready}
        onClick={() => void onClick()}
        className="rounded-lg bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
      >
        {busy ? 'Redirecting…' : 'Continue with Google'}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </main>
  );
}
