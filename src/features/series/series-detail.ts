import { DEFAULT_FREE_EPISODES, EPISODE_RANGE_SIZE, RELATED_LIMIT, SERIES_COPY, SERIES_QUERY_KEY } from '@/constants/series';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { loadCatalogue } from '@/features/catalogue/catalogue';
import { episodesLongLabel, genreLabel, languageLabel } from '@/features/home/home-feed';
import { getAllWatchProgress } from '@/features/progress/watch-progress';
import { mergeContinueWatching } from '@/features/progress/watch-progress-rules';
import { catalogueSource } from '@/lib/catalogue-source';
import type { ContinueWatchingItem, Series } from '@/types/home';
import type { EpisodeDetails, EpisodeRange, SeriesDetail, SeriesDetailRequest, SeriesEpisode, SeriesProgress } from '@/types/series';

/** The catalogue loaded but has no such series (removed, unpublished, or a mistyped link): not a network problem. */
export class SeriesNotFoundError extends Error {
  constructor(seriesId: string) {
    super(`Unknown series: ${seriesId}`);
    this.name = 'SeriesNotFoundError';
  }
}

/**
 * Single data entry point for the Series page (3.1-A). Today it reads the sample catalogue and
 * Home's Continue watching with this device's saved progress on top (3.2 §1.4); later the body
 * becomes the API / Supabase call and nothing else changes.
 */
export async function fetchSeriesDetail({ seriesId }: SeriesDetailRequest): Promise<SeriesDetail> {
  const { catalogue, continueWatching, episodeDetails } = await loadCatalogue();
  const saved = await getAllWatchProgress();
  return seriesDetailFrom(catalogue, mergeContinueWatching(continueWatching, saved, catalogue), { seriesId }, episodeDetails[seriesId]);
}

/** Pure body of `fetchSeriesDetail`, so tests can pass any catalogue and progress. */
export function seriesDetailFrom(
  catalogue: readonly Series[],
  continueWatching: readonly ContinueWatchingItem[],
  { seriesId }: SeriesDetailRequest,
  /** Cliffhanger lines and thumbnails by episode number (3.5-K); missing → null. */
  episodeDetails: Readonly<Record<number, EpisodeDetails>> = {},
): SeriesDetail {
  const series = catalogue.find((candidate) => candidate.id === seriesId);
  if (!series) throw new SeriesNotFoundError(seriesId);

  const watched = continueWatching.find((item) => item.series.id === seriesId);
  const progress: SeriesProgress | null = watched
    ? {
        episodeNumber: watched.lastWatched.number,
        positionSeconds: watched.positionSeconds ?? 0,
        durationSeconds: watched.durationSeconds ?? 0,
        furthestEpisodeNumber: Math.max(watched.lastWatched.number, watched.furthestEpisodeNumber ?? 0),
      }
    : null;
  const unlocked = unlockedThrough(progress);
  const free = freeEpisodesOf(series);

  const episodes: SeriesEpisode[] = Array.from({ length: series.releasedEpisodeCount }, (_, index) => ({
    seriesId,
    number: index + 1,
    isLocked: isEpisodeLocked(index + 1, free, unlocked),
    cliffhanger: episodeDetails[index + 1]?.cliffhanger ?? null,
    thumbnailUrl: episodeDetails[index + 1]?.thumbnailUrl ?? null,
    streamUid: episodeDetails[index + 1]?.streamUid ?? null,
    durationSeconds: episodeDetails[index + 1]?.durationSeconds ?? null,
  }));

  return { series, episodes, progress, related: relatedSeries(catalogue, series) };
}

/**
 * Series ids the static web export pre-renders a page for (3.1-S): the sample series in sample mode, none
 * live. Live series ids are not known at build time; their pages load through the host's single-page fallback.
 */
export function sampleSeriesIds(): string[] {
  return catalogueSource() === 'mock' ? MOCK_HOME_FEED.catalogue.map((series) => series.id) : [];
}

/**
 * Sample mode: known ids only, so a typo'd URL shows "Series not found" without a request (3.1-A).
 * Live mode: any admin-style slug is looked up (the catalogue is only known after the request); an id
 * that isn't live comes back from `fetchSeriesDetail` as an error.
 */
export function isKnownSeriesId(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  if (catalogueSource() === 'live') return /^[a-z0-9][a-z0-9-]{0,99}$/.test(id);
  return MOCK_HOME_FEED.catalogue.some((series) => series.id === id);
}

export const seriesQueryKey = (id: string) => [SERIES_QUERY_KEY, { id }] as const;

export function freeEpisodesOf(series: Series): number {
  return Number.isFinite(series.freeEpisodes) && series.freeEpisodes >= 0 ? series.freeEpisodes : DEFAULT_FREE_EPISODES;
}

/**
 * This viewer's sample unlocks: a Continue-watching series is open up to the furthest episode
 * reached (3.1-C), so going back to an earlier episode never locks later ones again (3.2-F).
 */
export function unlockedThrough(progress: Pick<SeriesProgress, 'episodeNumber' | 'furthestEpisodeNumber'> | null): number {
  if (!progress) return 0;
  return Math.max(0, progress.episodeNumber, progress.furthestEpisodeNumber ?? 0);
}

/** Where a page opening `episode` should start: the saved second when it's the saved episode, else 0 (3.2 §1.1). */
export function startSecondsFor(progress: SeriesProgress | null, episode: number): number {
  return progress && progress.episodeNumber === episode ? progress.positionSeconds : 0;
}

/** 3.1-C: locked when past the free episodes AND past what this viewer has unlocked. */
export function isEpisodeLocked(episodeNumber: number, freeEpisodes: number, unlocked: number): boolean {
  return episodeNumber > freeEpisodes && episodeNumber > unlocked;
}

/** The episode the page starts on: where the viewer left off, or EP 1. */
export function currentEpisodeOf(detail: Pick<SeriesDetail, 'progress' | 'episodes'>): number {
  const last = detail.episodes.length;
  const episode = detail.progress?.episodeNumber ?? 1;
  return last === 0 ? 1 : Math.min(Math.max(1, episode), last);
}

/** Chips of 30: 45 episodes → 1–30, 31–45; exactly 30 → one chip (3.1-L). */
export function episodeRanges(count: number, size: number = EPISODE_RANGE_SIZE): EpisodeRange[] {
  const ranges: EpisodeRange[] = [];
  for (let start = 1; start <= count; start += size) {
    const end = Math.min(count, start + size - 1);
    ranges.push({ start, end, label: SERIES_COPY.rangeLabel(start, end) });
  }
  return ranges;
}

/** Index of the chip holding `episode`, clamped to the chips that exist. */
export function rangeIndexFor(episode: number, size: number = EPISODE_RANGE_SIZE, count?: number): number {
  const index = Math.max(0, Math.floor((episode - 1) / size));
  if (count === undefined) return index;
  const last = Math.max(0, Math.ceil(count / size) - 1);
  return Math.min(index, last);
}

/** The first locked episode after `episode`, or null when every later one is open. */
export function nextLockedEpisode(episodes: readonly SeriesEpisode[], episode: number): number | null {
  return episodes.find((candidate) => candidate.number > episode && candidate.isLocked)?.number ?? null;
}

const tagsOf = (series: Series) => new Set(series.tags.map((tag) => tag.toLowerCase()));
const byLikesThenTitle = (a: Series, b: Series) => b.likeCount - a.likeCount || a.title.localeCompare(b.title);

/**
 * 3.1-O: same primary genre first, then series sharing a tag, each group most liked first, then A–Z.
 * The rest of the catalogue follows in the same order so the rail is never short (3.1-V).
 * The series itself is never included.
 */
export function relatedSeries(catalogue: readonly Series[], series: Series, limit: number = RELATED_LIMIT): Series[] {
  const tags = tagsOf(series);
  const tier = (candidate: Series) => {
    if (candidate.genre === series.genre) return 0;
    return candidate.tags.some((tag) => tags.has(tag.toLowerCase())) ? 1 : 2;
  };
  return catalogue
    .filter((candidate) => candidate.id !== series.id)
    .sort((a, b) => tier(a) - tier(b) || byLikesThenTitle(a, b))
    .slice(0, limit);
}

/** "60 episodes · Romance · Hindi · Completed" (phone, 3.1). */
export function seriesMeta(series: Series, { withGenre = true }: { withGenre?: boolean } = {}): string {
  return [
    episodesLongLabel(series),
    ...(withGenre ? [genreLabel(series.genre)] : []),
    languageLabel(series.language),
    series.status === 'completed' ? SERIES_COPY.completed : SERIES_COPY.ongoing,
  ].join(SERIES_COPY.metaSeparator);
}

/** "Now playing EP 12 of 60 · Romance · Hindi · Completed" (desktop, page 8). */
export function nowPlayingMeta(series: Series, episode: number): string {
  return [
    SERIES_COPY.nowPlaying(episode, series.episodeCount),
    genreLabel(series.genre),
    languageLabel(series.language),
    series.status === 'completed' ? SERIES_COPY.completed : SERIES_COPY.ongoing,
  ].join(SERIES_COPY.metaSeparator);
}

/** `?ep=12` → 12. Anything else (missing, not a whole number, out of range) → null. */
export function parseEpisodeParam(value: unknown, count: number): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const episode = Number(raw);
  return episode >= 1 && episode <= count ? episode : null;
}
