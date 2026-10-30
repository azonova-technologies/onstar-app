import * as Network from 'expo-network';

import { FEEDBACK_TABLE } from '@/constants/feedback';
import { isDuplicate, isOfflineState, sendFailureFor } from '@/features/feedback/feedback';
import { supabase } from '@/lib/supabase';
import type { FeedbackInsert, FeedbackSendFailure } from '@/types/feedback';

/** A send that didn't arrive, with the reason shown above the form (6.4-L). */
export class FeedbackSendError extends Error {
  constructor(readonly failure: FeedbackSendFailure) {
    super(`Feedback not sent: ${failure}`);
    this.name = 'FeedbackSendError';
  }
}

/** Offline right now (expo-network, as 6.2). A failed check counts as online. */
export async function isOffline(): Promise<boolean> {
  try {
    return isOfflineState(await Network.getNetworkStateAsync());
  } catch {
    return false;
  }
}

/**
 * Inserts one feedback row (6.4-I). No `.select()`: users can't read the table, so asking for the
 * row back would fail. A duplicate id means an earlier try already arrived, so it counts as sent
 * (6.4 Q6). Offline is checked first, so no request is made then.
 */
export async function sendFeedback(row: FeedbackInsert): Promise<void> {
  if (await isOffline()) throw new FeedbackSendError('offline');
  let error: { code?: unknown; message?: unknown } | null;
  try {
    ({ error } = await supabase.from(FEEDBACK_TABLE).insert(row));
  } catch (thrown) {
    error = thrown instanceof Error ? { message: thrown.message } : { message: String(thrown) };
  }
  if (!error || isDuplicate(error)) return;
  throw new FeedbackSendError(sendFailureFor(error, await isOffline()));
}
