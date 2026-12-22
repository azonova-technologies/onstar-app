import type { SyncKind } from '@/features/sync/sync-queue';

/**
 * The stores and data entry points call `notifySync` after a change. It does nothing until the
 * account-sync engine is running (mock catalogue, no session, tests), so the device keeps working alone.
 * No other imports: the stores may depend on this file without making a cycle.
 */
export type SyncHandler = {
  notify: (kind: SyncKind, seriesId: string, options?: { urgent?: boolean }) => void;
  /** Sends everything waiting, ignoring throttle and backoff, for at most `timeoutMs`. Never rejects. */
  flushAll: (timeoutMs: number) => Promise<void>;
};

let handler: SyncHandler | null = null;

export function setSyncHandler(next: SyncHandler | null): void {
  handler = next;
}

export function notifySync(kind: SyncKind, seriesId: string, options?: { urgent?: boolean }): void {
  try {
    handler?.notify(kind, seriesId, options);
  } catch {
    // Sync must never break the screen that changed something.
  }
}

/** Before signing out: the last saves reach the server while the session is still valid. */
export async function flushSyncBeforeSignOut(timeoutMs = 3000): Promise<void> {
  try {
    await handler?.flushAll(timeoutMs);
  } catch {
    // Signing out goes on.
  }
}
