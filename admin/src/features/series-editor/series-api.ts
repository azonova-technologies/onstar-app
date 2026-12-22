import { fetchAllPages } from '../../lib/paging';
import { supabase } from '../../lib/supabase';
import type { Tables, TablesUpdate } from '../../types/database';
import { toEditorEpisode, type EditorEpisode, type SeriesFormValues } from './editor-rules';

/** Plain Supabase calls for the editor. RLS (`is_admin()`) is the only gate; no mock data anywhere. */

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function fetchSeries(id: string): Promise<Tables<'series'> | null> {
  const { data, error } = await supabase.from('series').select('*').eq('id', id).maybeSingle();
  fail(error);
  return data;
}

export async function fetchEpisodes(seriesId: string): Promise<EditorEpisode[]> {
  const data = await fetchAllPages((from, to) =>
    supabase.from('episodes').select('*').eq('series_id', seriesId).order('position').order('id').range(from, to),
  );
  return data.map(toEditorEpisode).filter((episode): episode is EditorEpisode => episode !== null);
}

export async function fetchSeriesIds(): Promise<string[]> {
  const data = await fetchAllPages((from, to) => supabase.from('series').select('id').order('id').range(from, to));
  return data.map((row) => row.id);
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * Featured position and trending rank are deliberately absent: they belong to the Home rails & banners
 * page, so an open series form can never write back stale copies of them (new series start unplaced).
 */
function toSeriesFields(values: SeriesFormValues): TablesUpdate<'series'> {
  return {
    title: values.title.trim(),
    hook: blankToNull(values.hook),
    synopsis: blankToNull(values.synopsis),
    genre: blankToNull(values.genre),
    language: blankToNull(values.language),
    run_status: values.run_status,
    planned_episodes: values.planned_episodes,
    tags: values.tags,
    cast_members: values.cast_members,
    free_episode_count: values.free_episode_count,
    poster_url: values.poster_url,
    poster_r2_key: values.poster_r2_key,
    banner_url: values.banner_url,
    banner_r2_key: values.banner_r2_key,
  };
}

export async function createSeries(id: string, values: SeriesFormValues): Promise<void> {
  const { error } = await supabase.from('series').insert({ id, ...toSeriesFields(values), title: values.title.trim(), status: 'draft' });
  fail(error);
}

export async function updateSeries(id: string, values: SeriesFormValues): Promise<void> {
  const { error } = await supabase.from('series').update(toSeriesFields(values)).eq('id', id);
  fail(error);
}

/** Publishes the series; `episodeIds` (the ready run from EP 1) are published first so the app has something to show. */
export async function publishSeries(id: string, episodeIds: readonly string[]): Promise<void> {
  const now = new Date().toISOString();
  // Keep the first publish date when a series is published again.
  const { data: existing, error: readError } = await supabase.from('series').select('published_at').eq('id', id).maybeSingle();
  fail(readError);
  const seriesPublishedAt = existing?.published_at ?? now;
  if (episodeIds.length > 0) {
    const { error } = await supabase.from('episodes').update({ is_published: true, published_at: now }).in('id', [...episodeIds]);
    fail(error);
  }
  const { error } = await supabase.from('series').update({ status: 'live', published_at: seriesPublishedAt }).eq('id', id);
  if (error) {
    throw new Error(
      episodeIds.length > 0
        ? `The episodes were published, but the series update failed (${error.message}). Press Publish again to finish.`
        : error.message,
    );
  }
}

/** Unpublishing also frees the series' Featured slot: only live series appear on Home, and each slot is unique. */
export async function unpublishSeries(id: string): Promise<void> {
  const { error } = await supabase.from('series').update({ status: 'unpublished', hero_position: null }).eq('id', id);
  fail(error);
}

export async function deleteSeries(id: string): Promise<void> {
  const { data, error } = await supabase.from('series').delete().eq('id', id).select('id');
  fail(error);
  if (!data || data.length !== 1) throw new Error('The series was not deleted. Live series must be unpublished first.');
}

export async function insertEpisode(seriesId: string, position: number, title: string): Promise<string> {
  const { data, error } = await supabase
    .from('episodes')
    .insert({ series_id: seriesId, position, title, video_status: 'uploading', upload_started_at: new Date().toISOString() })
    .select('id')
    .single();
  fail(error);
  if (!data) throw new Error('The episode was not created');
  return data.id;
}

export async function updateEpisodeFields(id: string, patch: { title?: string; cliffhanger?: string | null }): Promise<void> {
  const { error } = await supabase.from('episodes').update(patch).eq('id', id);
  fail(error);
}

export async function setEpisodePublished(id: string, published: boolean): Promise<void> {
  const { error } = await supabase
    .from('episodes')
    .update(published ? { is_published: true, published_at: new Date().toISOString() } : { is_published: false, published_at: null })
    .eq('id', id);
  fail(error);
}

export async function reorderEpisodes(seriesId: string, orderedIds: readonly string[]): Promise<void> {
  const { error } = await supabase.rpc('reorder_episodes', { p_series_id: seriesId, p_episode_ids: [...orderedIds] });
  fail(error);
}

/** Deletes a draft episode, then closes the gap in positions so EP numbers stay 1..n. */
export async function deleteEpisode(seriesId: string, id: string, remainingIdsInOrder: readonly string[]): Promise<void> {
  const { data, error } = await supabase.from('episodes').delete().eq('id', id).select('id');
  fail(error);
  if (!data || data.length !== 1) throw new Error('The episode was not deleted. Unpublish it first.');
  if (remainingIdsInOrder.length > 0) {
    try {
      await reorderEpisodes(seriesId, remainingIdsInOrder);
    } catch (cause) {
      throw new Error(
        `The episode was deleted, but closing the position gap failed (${cause instanceof Error ? cause.message : 'unknown error'}). Use ↑ ↓ to fix the order.`,
      );
    }
  }
}

/** After the browser finished sending the file: uploading -> processing (the webhook may already have finished it). */
export async function markProcessing(episodeId: string, uid: string): Promise<void> {
  const { error } = await supabase
    .from('episodes')
    .update({ video_status: 'processing' })
    .eq('id', episodeId)
    .eq('stream_uid', uid)
    .eq('video_status', 'uploading');
  fail(error);
}

export async function markFailed(episodeId: string, reason: string, uid?: string): Promise<void> {
  let query = supabase
    .from('episodes')
    .update({ video_status: 'failed', error_reason: reason })
    .eq('id', episodeId)
    .in('video_status', ['uploading', 'processing']);
  if (uid) query = query.eq('stream_uid', uid);
  const { error } = await query;
  fail(error);
}

/** What the episode row says about its video right now. */
export type EpisodeVideoState = Pick<
  Tables<'episodes'>,
  'stream_uid' | 'video_status' | 'duration_seconds' | 'thumbnail_url' | 'error_reason' | 'upload_started_at'
>;

export async function fetchEpisodeVideoState(episodeId: string): Promise<EpisodeVideoState> {
  const { data, error } = await supabase
    .from('episodes')
    .select('stream_uid, video_status, duration_seconds, thumbnail_url, error_reason, upload_started_at')
    .eq('id', episodeId)
    .maybeSingle();
  fail(error);
  if (!data) throw new Error('The episode no longer exists');
  return data;
}

/**
 * Legacy path (Retry of a failed row, or an Edge Function deployed before the pending migration): puts a row back
 * to `state` after a retry upload failed. The Edge Function overwrites
 * stream_uid/status/duration/thumbnail when it issues the ticket (the Stream webhook finds the row by
 * stream_uid, so the new uid has to be on it), so the browser keeps the previous values and writes them back.
 * Guarded: it only touches a row that is still 'uploading' (and, when known, still holds `pendingUid`), so
 * it is a no-op when the ticket was never issued or a newer upload/webhook has already moved the row on.
 */
export async function restoreEpisodeVideo(episodeId: string, state: EpisodeVideoState, pendingUid?: string): Promise<void> {
  let query = supabase.from('episodes').update(state).eq('id', episodeId).eq('video_status', 'uploading');
  if (pendingUid) query = query.eq('stream_uid', pendingUid);
  const { error } = await query;
  fail(error);
}

/**
 * A replacement upload failed in this tab: free the pending slot and record why. The live video, status,
 * duration and thumbnail are not written. Guarded by the pending uid so a newer replacement is not cleared.
 */
export async function clearPendingReplacement(episodeId: string, pendingUid: string, reason: string): Promise<void> {
  const { error } = await supabase
    .from('episodes')
    .update({ pending_stream_uid: null, pending_upload_started_at: null, error_reason: reason })
    .eq('id', episodeId)
    .eq('pending_stream_uid', pendingUid);
  fail(error);
}
