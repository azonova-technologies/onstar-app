import type { Session } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { APPLE_PROVIDER } from '@/constants/auth';
import { DELETE_ACCOUNT_FUNCTION } from '@/constants/delete-account';
import { deleteFailureFor, statusOfInvokeError } from '@/features/delete-account/delete-account';
import { isOffline } from '@/features/feedback/feedback-actions';
import { requestAppleCredential } from '@/features/sign-in/apple-credential';
import { supabase } from '@/lib/supabase';
import type { AppleRevocation, DeleteAccountFailure, DeleteAccountOutcome } from '@/types/delete-account';

/** A deletion that didn't happen, with the reason shown above the form (6.5-K). */
export class DeleteAccountError extends Error {
  constructor(readonly failure: DeleteAccountFailure) {
    super(`Account not deleted: ${failure}`);
    this.name = 'DeleteAccountError';
  }
}

function usesApple(session: Session): boolean {
  return session.user.identities?.some((identity) => identity.provider === APPLE_PROVIDER) ?? false;
}

/**
 * A fresh one-time code from Apple, which the server needs to revoke the app's access. Closing the
 * sheet stops the deletion. Any other failure returns null: the account must still be deletable
 * (Apple TN3194).
 */
async function appleRevocation(): Promise<AppleRevocation | null> {
  const clientId = Constants.expoConfig?.ios?.bundleIdentifier;
  let credential;
  try {
    credential = await requestAppleCredential();
  } catch {
    return null;
  }
  if (!credential) throw new DeleteAccountError('appleCancelled');
  return credential.authorizationCode && clientId ? { authorizationCode: credential.authorizationCode, clientId } : null;
}

/**
 * Asks the `delete-account` Edge Function to delete the signed-in user (6.5-I, K). supabase-js
 * sends the session's token. Offline is checked first (UNKNOWN never counts, 6.4-T), so no request
 * is made then. On iOS an Apple account confirms with Apple first. Resolves only when the server
 * said ok.
 */
export async function requestAccountDeletion(): Promise<DeleteAccountOutcome> {
  if (await isOffline()) throw new DeleteAccountError('offline');

  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new DeleteAccountError('expired');

  const apple = usesApple(data.session);
  const revocation = apple && Platform.OS === 'ios' ? await appleRevocation() : null;

  let error: unknown = null;
  let answer: unknown = null;
  try {
    ({ data: answer, error } = await supabase.functions.invoke(DELETE_ACCOUNT_FUNCTION, {
      method: 'POST',
      body: revocation ? { apple: revocation } : {},
    }));
  } catch (thrown) {
    error = thrown;
  }
  if (!error) {
    const revoked = (answer as { appleRevoked?: unknown } | null)?.appleRevoked === true;
    return { appleAccessRemains: apple && !revoked };
  }
  const status = statusOfInvokeError(error);
  throw new DeleteAccountError(deleteFailureFor(status, status === null && (await isOffline())));
}
