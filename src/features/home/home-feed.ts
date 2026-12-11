import { HOME_COPY, HOME_RAIL_IDS, SERIES_STATUS_LABEL } from '@/constants/home';
import { collectionHref, genreHref } from '@/constants/routes';
import { GENRES, LANGUAGES } from '@/constants/taste-picker';
import { loadCatalogue } from '@/features/catalogue/catalogue';
import { getAllWatchProgress, getHistoryHidden } from '@/features/progress/watch-progress';
import { continueWatchingFraction, mergeContinueWatching } from '@/features/progress/watch-progress-rules';
import type { GenreFilter, HomeFeed, HomeRail, Series, SeriesCardModel } from '@/types/home';
import type { GenreId, LanguageId } from '@/types/taste-picker';

/**
 * Single data entry point for Home. The catalogue is what the admin site published (Supabase), or the
 * sample data in sample mode (`loadCatalogue`). Continue watching carries this device's saved progress
 * on top (3.2 §1.4).
 */
export async function fetchHomeFeed(): Promise<HomeFeed> {
  const { banners, trending, newReleases, catalogue, continueWatching } = await loadCatalogue();
  const saved = await getAllWatchProgress();
  const historyHidden = await getHistoryHidden();
  return {
    banners,
    trending,
    newReleases,
    catalogue,
    continueWatching: mergeContinueWatching(continueWatching, saved, catalogue),
    historyHidden,
  };
}

/** Known genres have a set label; a new one is shown as its slug in Title Case ("slice-of-life" → "Slice Of Life"). */
export function genreLabel(id: GenreId): string {
  const known = GENRES.find((genre) => genre.id === id)?.label;
  if (known) return known;
  return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Every genre present in the catalogue: well-known ones first in their set order, then any new
 * ones A to Z. A genre published in the admin shows up here, in the pills and in the rails, with no code change.
 */
export function deriveGenres(catalogue: readonly Series[]): { id: GenreId; label: string }[] {
  const present = new Set(catalogue.map((series) => series.genre));
  const known = GENRES.map((genre) => genre.id).filter((id) => present.has(id));
  const added = [...present].filter((id) => !known.includes(id)).sort((a, b) => a.localeCompare(b));
  return [...known, ...added].map((id) => ({ id, label: genreLabel(id) }));
}

export function languageLabel(id: LanguageId): string {
  return LANGUAGES.find((language) => language.id === id)?.label ?? id;
}

const joinMeta = (...parts: readonly string[]) => parts.join(HOME_COPY.metaSeparator);

/**
 * Counts say what can be watched now (2026-12-11): a card shows the released episodes; a longer line
 * adds the plan while more are coming ("1 of 5 episodes"). Progress ("EP 3 / 60") keeps the plan.
 */
export function episodesLongLabel(series: Pick<Series, 'episodeCount' | 'releasedEpisodeCount'>): string {
  return series.releasedEpisodeCount < series.episodeCount
    ? HOME_COPY.episodesOutOf(series.releasedEpisodeCount, series.episodeCount)
    : HOME_COPY.episodeCountLong(series.episodeCount);
}

/** "Romance · 60 eps" — Trending and genre rails. */
export function genreMeta(series: Series): string {
  return joinMeta(genreLabel(series.genre), HOME_COPY.episodeCount(series.releasedEpisodeCount));
}

/** "60 episodes · Romance · Hindi · Completed" — hero banner. */
export function heroMeta(series: Series): string {
  return joinMeta(
    episodesLongLabel(series),
    genreLabel(series.genre),
    languageLabel(series.language),
    SERIES_STATUS_LABEL[series.status],
  );
}

/** Rails above the genre section, in wireframe order. Empty rails are left out. */
export function buildFixedRails(feed: HomeFeed): HomeRail[] {
  const rails: HomeRail[] = [
    {
      id: HOME_RAIL_IDS.continueWatching,
      title: HOME_COPY.continueWatching,
      seeAllHref: collectionHref(HOME_RAIL_IDS.continueWatching),
      // Removed from History → off the rail too (5.2-E). Progress itself is kept.
      cards: feed.continueWatching.filter((item) => !feed.historyHidden?.[item.series.id]).map((item) => ({
        series: item.series,
        subtitle: HOME_COPY.episodeProgress(item.lastWatched.number, item.series.episodeCount),
        // Where in the episode the viewer stopped (3.2 §1.4).
        progress: continueWatchingFraction(item),
      })),
    },
    {
      id: HOME_RAIL_IDS.trending,
      title: HOME_COPY.trending,
      seeAllHref: collectionHref(HOME_RAIL_IDS.trending),
      cards: feed.trending.map((series, index) => ({ series, subtitle: genreMeta(series), rank: index + 1 })),
    },
    {
      id: HOME_RAIL_IDS.newReleases,
      title: HOME_COPY.newReleases,
      seeAllHref: collectionHref(HOME_RAIL_IDS.newReleases),
      cards: feed.newReleases.map((series) => ({
        series,
        subtitle: HOME_COPY.newEpisodes(series.releasedEpisodeCount, series.episodeCount),
      })),
    },
  ];
  return rails.filter((rail) => rail.cards.length > 0);
}

type GenreRailInput = {
  catalogue: readonly Series[];
  /** Saved genres; empty = show every genre. */
  pickedGenres: readonly GenreId[];
  /** Saved languages; empty = no language filter. */
  languages: readonly LanguageId[];
  filter: GenreFilter;
};

/**
 * One rail per genre, always in catalogue (`GENRES`) order.
 * - Filter "All": the picked genres, or every genre when none are saved.
 * - Filter = a genre: only that genre's rail, picked or not.
 * - Languages narrow each rail, unless that would leave it empty (then the whole genre shows).
 * A picked genre with no series is not drawn: rails come from what the catalogue holds.
 */
export function selectGenreRails({ catalogue, pickedGenres, languages, filter }: GenreRailInput): HomeRail[] {
  const genreIds =
    filter !== 'all'
      ? [filter]
      : deriveGenres(catalogue)
          .map((genre) => genre.id)
          .filter((id) => pickedGenres.length === 0 || pickedGenres.includes(id));

  return genreIds.map((id) => {
    const inGenre = catalogue.filter((series) => series.genre === id);
    const inLanguage = inGenre.filter((series) => languages.includes(series.language));
    const shown = languages.length > 0 && inLanguage.length > 0 ? inLanguage : inGenre;
    const cards: SeriesCardModel[] = shown.map((series) => ({
      series,
      subtitle: joinMeta(HOME_COPY.episodeCount(series.releasedEpisodeCount), languageLabel(series.language)),
    }));
    return { id, title: genreLabel(id), seeAllHref: genreHref(id), cards };
  });
}
