/**
 * A one-time message for the next Sign in screen, e.g. "Your account has been deleted." (6.5-L, Q2).
 * Kept in memory, not in the URL, so a refresh doesn't show it again.
 */
const pending: { message: string | null } = { message: null };

export function showOnSignIn(message: string): void {
  pending.message = message;
}

/** The waiting message, without using it up (for a screen's first draw). */
export function peekSignInNotice(): string | null {
  return pending.message;
}

/** The waiting message, once; later calls return null. */
export function takeSignInNotice(): string | null {
  const { message } = pending;
  pending.message = null;
  return message;
}
