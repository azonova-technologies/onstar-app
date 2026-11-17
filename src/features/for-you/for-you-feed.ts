import { FOR_YOU_COPY, FOR_YOU_FEED, FOR_YOU_FEED_QUERY_KEY } from '@/constants/for-you';
import { GENRES } from '@/constants/taste-picker';
import { mockFirstEpisode, MOCK_FOR_YOU_SERIES } from '@/data/mock-for-you';
import { loadCatalogue } from '@/features/catalogue/catalogue';
import { genreLabel } from '@/features/home/home-feed';
import { catalogueSource } from '@/lib/catalogue-source';
import { streamHlsUrl } from '@/lib/stream';
import type {
  EpisodeVideoSource,
  FeedEpisode,
  FeedPreferences,
  ForYouItem,
  ForYouPage,
  PlayableSource,
  VideoCapabilities,
} from '@/types/for-you';
import type { Series } from '@/types/home';
import type { EpisodeDetails } from '@/types/series';
import type { GenreId } from '@/types/taste-picker';

export const NO_PREFERENCES: FeedPreferences = { genres: [], languages: [] };

export function forYouFeedQueryKey(preferences: FeedPreferences) {
  return [...FOR_YOU_FEED_QUERY_KEY, { genres: preferences.genres, languages: preferences.languages }] as const;
}

type FetchForYouFeedInput = {
  /** From the previous page's `nextCursor`; null for the first page. */
  cursor: string | null;
  preferences: FeedPreferences;
};

/**
 * Single data entry point for For You. Replace the body with the real request when the API
 * exists (the server would then order the feed for the signed-in user).
 */
export async function fetchForYouFeed({ cursor, preferences }: FetchForYouFeedInput): Promise<ForYouPage> {
  if (catalogueSource() === 'mock') {
    return pageOf(orderForYouFeed(MOCK_FOR_YOU_SERIES, preferences), cursor, FOR_YOU_FEED.pageSize);
  }
  // Live: every published series, each opening on its EP 1 from Cloudflare Stream.
  const { catalogue, episodeDetails } = await loadCatalogue();
  return pageOf(orderForYouFeed(catalogue, preferences), cursor, FOR_YOU_FEED.pageSize, (entry) =>
    liveFirstEpisode(entry.id, episodeDetails[entry.id]?.[1]),
  );
}

/** EP 1 as the feed plays it: the Stream HLS playlist and the video's own thumbnail. */
export function liveFirstEpisode(seriesId: string, details: EpisodeDetails | undefined): FeedEpisode {
  return {
    seriesId,
    number: 1,
    source: { hlsUrl: streamHlsUrl(details?.streamUid), mp4Url: null },
    posterUrl: details?.thumbnailUrl ?? null,
    durationSeconds: details?.durationSeconds ?? 0,
  };
}

/** Cut one page out of an ordered list. A missing or unreadable cursor starts at the top. */
export function pageOf(
  series: readonly Series[],
  cursor: string | null,
  pageSize: number,
  firstEpisode: (series: Series) => FeedEpisode = (entry) => mockFirstEpisode(entry.id),
): ForYouPage {
  const parsed = cursor === null ? 0 : Number.parseInt(cursor, 10);
  const start = Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
  const end = Math.min(start + pageSize, series.length);
  const items: ForYouItem[] = series.slice(start, end).map((entry) => ({ series: entry, episode: firstEpisode(entry) }));
  return { items, nextCursor: end < series.length ? String(end) : null };
}

/**
 * Personal order for the feed:
 * - Saved languages narrow the feed, unless nothing would be left (then every language shows,
 *   same fallback as Home's genre rails).
 * - Series in picked genres come first, then the rest. Within each part genres take turns
 *   (in `GENRES` order) so the feed doesn't show the same genre twice in a row when it can avoid it.
 * - No picks → just the turn-taking mix of everything.
 */
export function orderForYouFeed(series: readonly Series[], preferences: FeedPreferences): Series[] {
  const inLanguage = series.filter((entry) => preferences.languages.includes(entry.language));
  const pool = preferences.languages.length > 0 && inLanguage.length > 0 ? inLanguage : series;

  const picked = pool.filter((entry) => preferences.genres.includes(entry.genre));
  const rest = pool.filter((entry) => !preferences.genres.includes(entry.genre));
  return [...interleaveByGenre(picked), ...interleaveByGenre(rest)];
}

/** Round-robin across genres (in `GENRES` order), keeping each genre's own order. */
export function interleaveByGenre(series: readonly Series[]): Series[] {
  const queues = new Map<GenreId, Series[]>();
  for (const genre of GENRES) queues.set(genre.id, []);
  for (const entry of series) {
    const queue = queues.get(entry.genre);
    if (queue) queue.push(entry);
    else queues.set(entry.genre, [entry]);
  }

  const result: Series[] = [];
  let added = true;
  while (added) {
    added = false;
    for (const queue of queues.values()) {
      const next = queue.shift();
      if (next) {
        result.push(next);
        added = true;
      }
    }
  }
  return result;
}

/** "EP 1 · Romance · 60 episodes" (wireframe 2.2). */
export function forYouMeta(item: ForYouItem): string {
  return [
    FOR_YOU_COPY.episodeLabel(item.episode.number),
    genreLabel(item.series.genre),
    FOR_YOU_COPY.episodesLong(item.series.episodeCount),
  ].join(FOR_YOU_COPY.metaSeparator);
}

/** Screen-reader name of a card: "Title, EP 1, Romance · 60 episodes". */
export function forYouCardLabel(item: ForYouItem): string {
  const genreAndCount = [genreLabel(item.series.genre), FOR_YOU_COPY.episodesLong(item.series.episodeCount)].join(
    FOR_YOU_COPY.metaSeparator,
  );
  return `${item.series.title}, ${FOR_YOU_COPY.episodeLabel(item.episode.number)}, ${genreAndCount}`;
}

/** 999 → "999", 1 200 → "1.2K", 215 700 → "216K", 1 250 000 → "1.3M". No `Intl` (Hermes support varies). */
export function formatCount(count: number): string {
  const value = Math.max(0, Math.floor(count));
  const units: readonly [number, string][] = [
    [1_000_000_000, 'B'],
    [1_000_000, 'M'],
    [1_000, 'K'],
  ];
  for (const [size, suffix] of units) {
    if (value >= size) {
      const scaled = value / size;
      const rounded = scaled >= 100 ? Math.round(scaled).toString() : (Math.round(scaled * 10) / 10).toString();
      return `${rounded}${suffix}`;
    }
  }
  return value.toString();
}

/**
 * Pick what to play: HLS where the platform plays it natively, else HLS through hls.js,
 * else the MP4. Null = nothing this platform can play.
 */
export function pickPlayableSource(source: EpisodeVideoSource, capabilities: VideoCapabilities): PlayableSource | null {
  if (source.hlsUrl && capabilities.nativeHls) return { kind: 'native-hls', uri: source.hlsUrl };
  if (source.hlsUrl && capabilities.hlsJs) return { kind: 'hls-js', uri: source.hlsUrl };
  if (source.mp4Url !== null) return { kind: 'file', asset: source.mp4Url };
  return null;
}
