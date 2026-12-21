/** Pure access rules for the admin site, kept free of React and Supabase so they can be unit tested. */

export type AdminCheck = 'pending' | 'error' | 'admin' | 'not_admin';

/**
 * What the route guard does:
 * - `login`  no session (or Supabase not configured) → send to /login
 * - `wait`   still finding out → blank screen, never a flash of admin content
 * - `error`  the allowlist check failed → retry / sign out
 * - `deny`   signed in but not on the allowlist → end the session, back to /login with a message
 * - `allow`  on the allowlist → show the page
 */
export type AccessDecision = 'login' | 'wait' | 'error' | 'deny' | 'allow';

export function accessDecision(input: {
  configured: boolean;
  ready: boolean;
  hasSession: boolean;
  check: AdminCheck;
}): AccessDecision {
  if (!input.configured) return 'login';
  if (!input.ready) return 'wait';
  if (!input.hasSession) return 'login';
  if (input.check === 'pending') return 'wait';
  if (input.check === 'error') return 'error';
  return input.check === 'admin' ? 'allow' : 'deny';
}

/** Shown on the sign-in page after the session ended. */
export type SignInNotice =
  | { kind: 'signed_out' }
  | { kind: 'no_access'; email: string | null }
  | { kind: 'oauth_error'; message: string };

export function noticeText(notice: SignInNotice): string {
  switch (notice.kind) {
    case 'signed_out':
      return 'You’ve signed out. Sign in again to continue.';
    case 'no_access':
      return `${notice.email ?? 'That account'} doesn’t have admin access. Ask an existing admin to add you, or sign in with a different Google account.`;
    case 'oauth_error':
      return `Sign-in didn’t complete: ${notice.message}`;
  }
}

/**
 * Google / Supabase report a failed or cancelled sign-in by redirecting back with
 * `error_description` in the query string or the hash. Returns that message, or null.
 */
export function oauthErrorFrom(search: string, hash: string): string | null {
  for (const part of [search, hash]) {
    const params = new URLSearchParams(part.replace(/^[?#]/, ''));
    const message = params.get('error_description') ?? params.get('error');
    if (message) return message; // URLSearchParams already decoded "+" and %XX
  }
  return null;
}
