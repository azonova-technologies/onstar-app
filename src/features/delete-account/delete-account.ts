import type { Session } from '@supabase/supabase-js';

import { DELETE_ACCOUNT_COPY, DELETE_CONFIRM_WORD } from '@/constants/delete-account';
import type { AuthStatus } from '@/types/auth';
import type { DeleteAccountAccess, DeleteAccountFailure } from '@/types/delete-account';

/** "DELETE", with spaces around it allowed; case matters (6.5-C). */
export function isConfirmed(value: string): boolean {
  return value.trim() === DELETE_CONFIRM_WORD;
}

/** Any account, guest (anonymous) or Google, can be deleted; no session gets the Sign in card (6.5-G). */
export function deleteAccountAccess(status: AuthStatus, session: Session | null): DeleteAccountAccess {
  if (status === 'restoring') return 'restoring';
  return session ? 'hasAccount' : 'noAccount';
}

/**
 * What a failed call means (6.5-K): offline (checked again after a network error), an expired or
 * refused session (401), or anything else.
 */
export function deleteFailureFor(status: number | null, offline: boolean): DeleteAccountFailure {
  if (offline) return 'offline';
  if (status === 401) return 'expired';
  return 'failed';
}

export function deleteFailureMessage(failure: DeleteAccountFailure): string {
  if (failure === 'offline') return DELETE_ACCOUNT_COPY.offline;
  if (failure === 'appleCancelled') return DELETE_ACCOUNT_COPY.appleCancelled;
  if (failure === 'expired') return DELETE_ACCOUNT_COPY.expired;
  return DELETE_ACCOUNT_COPY.failed;
}

/** The HTTP status of a `functions.invoke` error (FunctionsHttpError keeps the Response as `context`). */
export function statusOfInvokeError(error: unknown): number | null {
  const context = (error as { context?: { status?: unknown } } | null)?.context;
  return typeof context?.status === 'number' ? context.status : null;
}
