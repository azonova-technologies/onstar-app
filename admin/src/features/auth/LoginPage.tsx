import { useState } from 'react';
import { Navigate } from 'react-router-dom';

import { isSupabaseConfigured } from '../../lib/supabase';
import { signInWithGoogle, useAuthStore } from './auth-store';

export function LoginPage() {
  const { session, ready } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-white text-black">
      <div className="flex items-center gap-2">
        <span className="text-2xl text-black">★</span>
        <span className="text-xl font-extrabold">OnStar Admin</span>
      </div>
      <p className="text-sm text-neutral-600">Sign in with your Google account to continue.</p>
      {!isSupabaseConfigured ? (
        <p role="alert" className="max-w-sm rounded-lg border-2 border-red-700 p-3 text-center text-sm text-red-700">
          Missing Supabase settings. Copy <code>.env.example</code> to <code>.env.local</code> and fill it in.
        </p>
      ) : null}
      <button
        type="button"
        disabled={busy || !isSupabaseConfigured}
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
