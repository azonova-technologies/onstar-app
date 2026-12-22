import { LANGUAGES } from '@/constants/taste-picker';
import type { HomeBanner, Series } from '@/types/home';
import type { EpisodeDetails } from '@/types/series';
import type { LanguageId } from '@/types/taste-picker';

/** Columns read from `public.series` (live series only; RLS also hides drafts from viewers). */
export type LiveSeriesRow = {
  id: string;
  title: string;
  hook: string | null;
  synopsis: string | null;
  genre: string | null;
  language: string | null;
  run_status: string | null;
  planned_episodes: number | null;
  free_episode_count: number | null;
  poster_url: string | null;
  banner_url: string | null;
  hero_position: number | null;
  trending_rank: number | null;
  tags: string[] | null;
  cast_members: string[] | null;
  published_at: string | null;
  like_count: number | null;
};

/** Columns read from `public.episodes` (published and ready only). */
export type LiveEpisodeRow = {
  series_id: string;
  position: number;
  title: string | null;
  cliffhanger: string | null;
  stream_uid: string | null;
  duration_seconds: number | null;
  thumbnail_url: string | null;
};

export type LiveCatalogue = {
  catalogue: readonly Series[];
  banners: readonly HomeBanner[];
  trending: readonly Series[];
  newReleases: readonly Series[];
  /** Per series, per episode number. */
  episodeDetails: Readonly<Record<string, Readonly<Record<number, EpisodeDetails>>>>;
};

/** Series published within this many days count as "New" (Search filter, Home's New releases). */
export const NEW_RELEASE_DAYS = 14;

const LANGUAGE_IDS: ReadonlySet<string> = new Set(LANGUAGES.map((language) => language.id));

/**
 * The episodes a viewer can watch: an unbroken run from EP 1 where every episode is published, ready
 * and has a video. RLS lets a ready EP 5 through even when EP 3 isn't ready, so the gap is closed here
 * the same way the admin editor does ("App shows EP 1–N", `appShowsCount`).
 */
export function playableRun(rows: readonly LiveEpisodeRow[]): LiveEpisodeRow[] {
  const byPosition = new Map<number, LiveEpisodeRow>();
  for (const row of rows) if (row.stream_uid) byPosition.set(row.position, row);
  const run: LiveEpisodeRow[] = [];
  for (let position = 1; ; position += 1) {
    const row = byPosition.get(position);
    if (!row) return run;
    run.push(row);
  }
}

const dateOnly = (iso: string | null, fallback: Date): string => (iso ?? fallback.toISOString()).slice(0, 10);

const byPublishedThenTitle = (a: Series, b: Series) => b.publishedAt.localeCompare(a.publishedAt) || a.title.localeCompare(b.title);

/** Builds everything Home, Series, Search, Genre and For You read, from the two tables. Pure, so tests can feed any rows. */
export function buildLiveCatalogue(
  seriesRows: readonly LiveSeriesRow[],
  episodeRows: readonly LiveEpisodeRow[],
  now: Date = new Date(),
): LiveCatalogue {
  const episodesBySeries = new Map<string, LiveEpisodeRow[]>();
  for (const row of episodeRows) {
    const list = episodesBySeries.get(row.series_id) ?? [];
    list.push(row);
    episodesBySeries.set(row.series_id, list);
  }

  const heroOrder = new Map<string, number>();
  const trendingOrder = new Map<string, number>();
  const episodeDetails: Record<string, Record<number, EpisodeDetails>> = {};
  const catalogue: Series[] = [];

  for (const row of seriesRows) {
    const run = playableRun(episodesBySeries.get(row.id) ?? []);
    // Nothing watchable yet, or no genre / a language the app has no tab for: not shown. Any genre slug is allowed.
    if (run.length === 0) continue;
    const genre = row.genre?.trim().toLowerCase();
    if (!genre || !row.language || !LANGUAGE_IDS.has(row.language)) continue;

    const publishedAt = dateOnly(row.published_at, now);
    const ageDays = (now.getTime() - new Date(publishedAt).getTime()) / 86_400_000;
    catalogue.push({
      id: row.id,
      title: row.title,
      genre,
      language: row.language as LanguageId,
      episodeCount: Math.max(row.planned_episodes ?? 0, run.length),
      releasedEpisodeCount: run.length,
      status: row.run_status === 'completed' ? 'completed' : 'ongoing',
      hook: row.hook ?? '',
      synopsis: row.synopsis ?? '',
      freeEpisodes: row.free_episode_count ?? 0,
      posterUrl: row.poster_url,
      bannerUrl: row.banner_url,
      likeCount: row.like_count ?? 0,
      tags: row.tags ?? [],
      cast: row.cast_members ?? [],
      isNew: ageDays <= NEW_RELEASE_DAYS,
      publishedAt,
    });
    if (row.hero_position !== null) heroOrder.set(row.id, row.hero_position);
    if (row.trending_rank !== null) trendingOrder.set(row.id, row.trending_rank);
    episodeDetails[row.id] = Object.fromEntries(
      run.map((episode) => [
        episode.position,
        {
          cliffhanger: episode.cliffhanger,
          thumbnailUrl: episode.thumbnail_url,
          streamUid: episode.stream_uid,
          durationSeconds: episode.duration_seconds,
        } satisfies EpisodeDetails,
      ]),
    );
  }

  catalogue.sort(byPublishedThenTitle);
  const rank = (order: Map<string, number>, series: Series) => order.get(series.id) ?? Number.POSITIVE_INFINITY;

  const banners = catalogue
    .filter((series) => heroOrder.has(series.id))
    .sort((a, b) => rank(heroOrder, a) - rank(heroOrder, b) || byPublishedThenTitle(a, b))
    .map((series): HomeBanner => ({ id: `banner-${series.id}`, series }));
  const trending = catalogue
    .filter((series) => trendingOrder.has(series.id))
    .sort((a, b) => rank(trendingOrder, a) - rank(trendingOrder, b) || b.likeCount - a.likeCount || byPublishedThenTitle(a, b));
  const newReleases = catalogue.filter((series) => series.isNew);

  return { catalogue, banners, trending, newReleases, episodeDetails };
}

const SERIES_COLUMNS =
  'id,title,hook,synopsis,genre,language,run_status,planned_episodes,free_episode_count,poster_url,banner_url,hero_position,trending_rank,tags,cast_members,published_at,like_count';
const EPISODE_COLUMNS = 'series_id,position,title,cliffhanger,stream_uid,duration_seconds,thumbnail_url';

/** PostgREST caps one response (1000 rows by default): page until a short page so nothing is silently dropped. */
const PAGE_SIZE = 1000;

type Page = { data: unknown[] | null; error: { message: string } | null };

/** Exported for tests: babel-jest leaves `import()` untouched, so the client load below can't run under jest. */
export async function fetchAllPages(label: string, fetchPage: (from: number, to: number) => PromiseLike<Page>): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Couldn't load ${label}: ${error.message}`);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

type LiveClient = Pick<typeof import('@/lib/supabase').supabase, 'from'>;

/** Loaded on demand: sample mode and the unit tests never need the client (it throws without env values). */
const loadSupabase = async (): Promise<LiveClient> => (await import('@/lib/supabase')).supabase;

/**
 * Reads the live catalogue from Supabase as the signed-in (or guest) viewer.
 * `getClient` is a testability seam only: babel-jest cannot run the `import()` above, so tests pass a fake client.
 */
export async function fetchLiveCatalogue(now: Date = new Date(), getClient: () => Promise<LiveClient> = loadSupabase): Promise<LiveCatalogue> {
  const supabase = await getClient();
  // A stable order keeps pages from overlapping or skipping rows between requests.
  const [seriesRows, episodeRows] = await Promise.all([
    fetchAllPages('series', (from, to) =>
      supabase.from('series').select(SERIES_COLUMNS).eq('status', 'live').order('id', { ascending: true }).range(from, to),
    ),
    fetchAllPages('episodes', (from, to) =>
      supabase
        .from('episodes')
        .select(EPISODE_COLUMNS)
        .eq('is_published', true)
        .eq('video_status', 'ready')
        .order('series_id', { ascending: true })
        .order('position', { ascending: true })
        .range(from, to),
    ),
  ]);
  return buildLiveCatalogue(seriesRows as LiveSeriesRow[], episodeRows as LiveEpisodeRow[], now);
}
