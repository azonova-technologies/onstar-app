import { DELETE_ACCOUNT_FUNCTION } from '@/constants/delete-account';
import { deleteFailureFor, statusOfInvokeError } from '@/features/delete-account/delete-account';
import { isOffline } from '@/features/feedback/feedback-actions';
import { supabase } from '@/lib/supabase';
import type { DeleteAccountFailure } from '@/types/delete-account';

/** A deletion that didn't happen, with the reason shown above the form (6.5-K). */
export class DeleteAccountError extends Error {
  constructor(readonly failure: DeleteAccountFailure) {
    super(`Account not deleted: ${failure}`);
    this.name = 'DeleteAccountError';
  }
}

/**
 * Asks the `delete-account` Edge Function to delete the signed-in user (6.5-I, K). supabase-js
 * sends the session's token. Offline is checked first (UNKNOWN never counts, 6.4-T), so no request
 * is made then. Resolves only when the server said ok.
 */
export async function requestAccountDeletion(): Promise<void> {
  if (await isOffline()) throw new DeleteAccountError('offline');

  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new DeleteAccountError('expired');

  let error: unknown = null;
  try {
    ({ error } = await supabase.functions.invoke(DELETE_ACCOUNT_FUNCTION, { method: 'POST', body: {} }));
  } catch (thrown) {
    error = thrown;
  }
  if (!error) return;
  const status = statusOfInvokeError(error);
  throw new DeleteAccountError(deleteFailureFor(status, status === null && (await isOffline())));
}
