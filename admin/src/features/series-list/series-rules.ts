import type { EpisodeCounts, RunStatus, SeriesStatus } from '../../lib/format';
import type { Tables } from '../../types/database';

/**
 * One row of `admin_series_overview` with the nullable view columns made safe. The view is the single
 * source of the counts and of `needs_attention`; nothing in the UI re-derives either.
 */
export type OverviewRow = EpisodeCounts & {
  id: string;
  title: string;
  genre: string | null;
  language: string | null;
  free_episode_count: number;
  hero_position: number | null;
  trending_rank: number | null;
  poster_url: string | null;
  tags: string[];
  needs_attention: boolean;
  /** Length of the app's playable run from EP 1 — the exact gate the consumer app uses (`playableRun`). */
  playable: number;
  updated_at: string;
};

export type SeriesFilter = 'all' | 'live' | 'draft' | 'attention';

const STATUS_ORDER: Record<SeriesStatus, number> = { live: 0, draft: 1, unpublished: 2 };

function isSeriesStatus(value: string | null): value is SeriesStatus {
  return value === 'live' || value === 'draft' || value === 'unpublished';
}

function isRunStatus(value: string | null): value is RunStatus {
  return value === 'ongoing' || value === 'completed';
}

/** Returns null for a row the page cannot show (missing key fields); the page then skips it. */
export function toOverviewRow(raw: Tables<'admin_series_overview'>): OverviewRow | null {
  if (raw.id === null || raw.title === null || raw.updated_at === null) return null;
  if (!isSeriesStatus(raw.status) || !isRunStatus(raw.run_status)) return null;
  return {
    id: raw.id,
    title: raw.title,
    genre: raw.genre,
    language: raw.language,
    status: raw.status,
    run_status: raw.run_status,
    planned_episodes: raw.planned_episodes ?? 0,
    free_episode_count: raw.free_episode_count ?? 0,
    hero_position: raw.hero_position,
    trending_rank: raw.trending_rank,
    poster_url: raw.poster_url,
    tags: raw.tags ?? [],
    live: raw.live ?? 0,
    ready: raw.ready ?? 0,
    processing: raw.processing ?? 0,
    uploading: raw.uploading ?? 0,
    failed: raw.failed ?? 0,
    added: raw.added ?? 0,
    held_back: raw.held_back ?? 0,
    poster_missing: raw.poster_missing ?? false,
    needs_attention: raw.needs_attention ?? false,
    playable: raw.playable ?? 0,
    updated_at: raw.updated_at,
  };
}

/** status (live, draft, unpublished), then hero position ascending with empty last, then newest update first. */
export function sortRows(rows: readonly OverviewRow[]): OverviewRow[] {
  return [...rows].sort((a, b) => {
    const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (byStatus !== 0) return byStatus;
    const aHero = a.hero_position ?? Number.POSITIVE_INFINITY;
    const bHero = b.hero_position ?? Number.POSITIVE_INFINITY;
    if (aHero !== bHero) return aHero < bHero ? -1 : 1;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });
}

function matchesFilter(row: OverviewRow, filter: SeriesFilter): boolean {
  switch (filter) {
    case 'all':
      return true; // Unpublished series appear here only.
    case 'live':
      return row.status === 'live';
    case 'draft':
      return row.status === 'draft';
    case 'attention':
      return row.needs_attention;
  }
}

/** Case-insensitive match on the title and on any tag. An empty query matches everything. */
export function matchesQuery(row: OverviewRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === '') return true;
  return row.title.toLowerCase().includes(needle) || row.tags.some((tag) => tag.toLowerCase().includes(needle));
}

export function visibleRows(rows: readonly OverviewRow[], filter: SeriesFilter, query: string): OverviewRow[] {
  return sortRows(rows.filter((row) => matchesFilter(row, filter) && matchesQuery(row, query)));
}

/** Header sub-count inputs: every series, and how many are live. */
export function headerCounts(rows: readonly OverviewRow[]): { total: number; live: number } {
  return { total: rows.length, live: rows.filter((row) => row.status === 'live').length };
}
