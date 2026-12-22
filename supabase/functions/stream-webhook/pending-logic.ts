// Pure decision: which episodes row does a Stream event apply to, and what is written. Kept free of Deno /
// network so the admin's Vitest suite can test it (admin/src/lib/pending-replacement.test.ts).
//
// An event is matched on the PENDING uid first (a replacement being swapped in), then on the live uid.
// Anything else (an abandoned or already replaced uid) matches nothing and is ignored.

import type { EpisodeUpdate } from './webhook-logic.ts';

export type EpisodeKeyRow = {
  id: string;
  video_status: string;
  stream_uid: string | null;
  pending_stream_uid: string | null;
};

export type WebhookWrite = {
  /** The update is applied with `.eq(guard.column, guard.uid)` so it is atomic and a lost race writes nothing. */
  guard: { column: 'pending_stream_uid' | 'stream_uid'; uid: string };
  patch: Record<string, unknown>;
};

export function planWebhookWrite(row: EpisodeKeyRow, uid: string, update: EpisodeUpdate): WebhookWrite | null {
  if (row.pending_stream_uid === uid) {
    const guard = { column: 'pending_stream_uid', uid } as const;
    if (update.video_status === 'ready') {
      return {
        guard,
        patch: {
          stream_uid: uid,
          video_status: 'ready',
          duration_seconds: update.duration_seconds,
          thumbnail_url: update.thumbnail_url,
          error_reason: null,
          pending_stream_uid: null,
          pending_upload_started_at: null,
        },
      };
    }
    return { guard, patch: { pending_stream_uid: null, pending_upload_started_at: null, error_reason: update.error_reason } };
  }
  if (row.stream_uid === uid) {
    // A late failure must never downgrade a video that is already live and ready.
    if (update.video_status === 'failed' && row.video_status === 'ready') return null;
    return { guard: { column: 'stream_uid', uid }, patch: { ...update } };
  }
  return null;
}

/** Postgres "undefined column" (42703): the pending_* migration has not been applied yet. */
export function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === '42703' || /column .*pending_.* does not exist/i.test(error.message ?? '');
}
