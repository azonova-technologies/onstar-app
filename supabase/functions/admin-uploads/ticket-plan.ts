// Pure rules for what a video upload ticket writes to `episodes`. No Deno or network access here so the
// admin's Vitest suite can test them (admin/src/lib/pending-replacement.test.ts).
//
// Replacing a READY video must not touch the live columns: the new Stream uid is parked in
// pending_stream_uid and only the stream-webhook swaps it in once Stream says it is ready. Everything else
// (brand-new episode, Retry of a failed row, a row still processing) keeps the direct path.

/** An abandoned pending upload is dropped after the same 2 h window as the stuck-upload sweep. */
export const PENDING_EXPIRY_MS = 2 * 60 * 60 * 1000;

export type EpisodeVideoRow = {
  video_status: string;
  stream_uid: string | null;
  pending_stream_uid: string | null;
  pending_upload_started_at: string | null;
};

export type TicketPlan = { mode: 'replace' } | { mode: 'direct' } | { mode: 'busy' };

export function isPendingFresh(row: Pick<EpisodeVideoRow, 'pending_stream_uid' | 'pending_upload_started_at'>, now: Date): boolean {
  if (row.pending_stream_uid === null) return false;
  if (row.pending_upload_started_at === null) return false;
  return now.getTime() - new Date(row.pending_upload_started_at).getTime() <= PENDING_EXPIRY_MS;
}

export function planTicket(row: EpisodeVideoRow, now: Date): TicketPlan {
  if (row.video_status === 'ready' && row.stream_uid !== null) {
    return isPendingFresh(row, now) ? { mode: 'busy' } : { mode: 'replace' };
  }
  return { mode: 'direct' };
}

/** `withPendingColumns` is false only while the migration is not applied yet (old schema). */
export function ticketPatch(plan: { mode: 'replace' } | { mode: 'direct' }, uid: string, now: Date, withPendingColumns = true): Record<string, unknown> {
  if (plan.mode === 'replace') {
    return { pending_stream_uid: uid, pending_upload_started_at: now.toISOString(), error_reason: null };
  }
  return {
    stream_uid: uid,
    video_status: 'uploading',
    upload_started_at: now.toISOString(),
    error_reason: null,
    duration_seconds: null,
    thumbnail_url: null,
    ...(withPendingColumns ? { pending_stream_uid: null, pending_upload_started_at: null } : {}),
  };
}
