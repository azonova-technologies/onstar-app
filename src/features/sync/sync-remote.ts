import type { RemotePort } from '@/features/sync/sync-engine';
import { supabase } from '@/lib/supabase';

/**
 * Supabase side of the account sync (W3). Tables: `saved_series`, `series_likes`, `watch_progress`
 * (supabase/migrations/20261207000000_account_saves_likes_progress.sql). RLS limits every row to the
 * signed-in user, so the user id is also sent explicitly on writes (the policies check it).
 */
const PAGE = 1000;

async function fetchAll<Row>(table: string, columns: string, userId: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq('user_id', userId)
      .order('series_id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const page = (data ?? []) as unknown as Row[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

function check({ error }: { error: unknown }): void {
  if (error) throw error;
}

export const supabaseRemote: RemotePort = {
  fetchSaves: (userId) => fetchAll('saved_series', 'series_id, saved_at, seen_released_count', userId),
  fetchLikes: async (userId) => (await fetchAll<{ series_id: string }>('series_likes', 'series_id', userId)).map((row) => row.series_id),
  fetchProgress: (userId) =>
    fetchAll(
      'watch_progress',
      'series_id, episode_number, position_seconds, duration_seconds, furthest_episode_number, hidden_at, updated_at',
      userId,
    ),
  upsertSave: async (userId, row) =>
    check(await supabase.from('saved_series').upsert({ user_id: userId, ...row }, { onConflict: 'user_id,series_id' })),
  deleteSave: async (userId, seriesId) =>
    check(await supabase.from('saved_series').delete().eq('user_id', userId).eq('series_id', seriesId)),
  upsertLike: async (userId, seriesId) =>
    check(
      await supabase
        .from('series_likes')
        .upsert({ user_id: userId, series_id: seriesId }, { onConflict: 'user_id,series_id', ignoreDuplicates: true }),
    ),
  deleteLike: async (userId, seriesId) =>
    check(await supabase.from('series_likes').delete().eq('user_id', userId).eq('series_id', seriesId)),
  upsertProgress: async (userId, row) =>
    check(await supabase.from('watch_progress').upsert({ user_id: userId, ...row }, { onConflict: 'user_id,series_id' })),
};
