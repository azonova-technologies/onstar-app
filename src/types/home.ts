import type { Href } from 'expo-router';

import type { GenreId, LanguageId } from '@/types/taste-picker';

export type SeriesStatus = 'ongoing' | 'completed';

export type Series = {
  id: string;
  title: string;
  genre: GenreId;
  language: LanguageId;
  /** Planned total, e.g. 60. */
  episodeCount: number;
  /** Equal to `episodeCount` once completed; lower while new episodes are still dropping. */
  releasedEpisodeCount: number;
  status: SeriesStatus;
  /** Short synopsis hook (Series page, desktop hero, For You card). */
  hook: string;
  /** Full synopsis, 3–4 lines (Series page 3.1: clamped to 2 lines on phones, in full on desktop). */
  synopsis: string;
  /** Episodes 1…N are free for everyone; set per series in Admin. Usually 4 (3.1-B). */
  freeEpisodes: number;
  /** Null until artwork exists; the card draws a themed 9:16 tile instead. */
  posterUrl: string | null;
  /** Wide 16:9 artwork for the desktop hero; the poster stands in while it is missing. */
  bannerUrl?: string | null;
  /** Likes from everyone (For You heart count), not counting this viewer's own like. */
  likeCount: number;
  /** Free-form labels Search matches on (2.3), e.g. "CEO", "contract marriage". */
  tags: readonly string[];
  /** Lead actors, as shown to viewers. Search matches on these (2.3). */
  cast: readonly string[];
  /** Recently added to the catalogue (Search "New" filter). The API will set this; the sample data marks Home's New releases. */
  isNew: boolean;
  /** When the series went live, as an ISO date ("2026-10-12"). Orders the Genre page's Newest sort (2.5-C). */
  publishedAt: string;
};

export type Episode = {
  seriesId: string;
  /** 1-based. */
  number: number;
};

export type ContinueWatchingItem = {
  series: Series;
  lastWatched: Episode;
  /** Where in `lastWatched` the viewer stopped (3.2). Missing → the start. */
  positionSeconds?: number;
  /** Length of `lastWatched`; 0 / missing while unknown. The poster bar is position / duration. */
  durationSeconds?: number;
  /** ISO time of the last save; the rail is newest first (3.2). */
  updatedAt?: string;
  /** Furthest episode reached, for the lock rule (3.2-F). Missing → `lastWatched.number`. */
  furthestEpisodeNumber?: number;
};

export type HomeBanner = {
  id: string;
  series: Series;
};

/** Everything the Home screen needs in one payload — the shape a future `/home` API returns. */
export type HomeFeed = {
  banners: readonly HomeBanner[];
  /** Every series with progress (My List and History read it in full). */
  continueWatching: readonly ContinueWatchingItem[];
  /** Series removed from History (5.2-E): the Continue-watching rail leaves them out. Missing → none. */
  historyHidden?: Readonly<Record<string, string>>;
  /** Already ranked: index 0 is #1. */
  trending: readonly Series[];
  newReleases: readonly Series[];
  /** Pool the genre rails are cut from. */
  catalogue: readonly Series[];
};

export type SeriesCardModel = {
  series: Series;
  /** Second line under the title, e.g. "EP 12 / 60" or "Romance · 60 eps". */
  subtitle: string;
  /** Spoken in place of `subtitle` when the short form reads badly, e.g. "60 episodes" for "60 eps" (2.5-I). */
  accessibleSubtitle?: string;
  /** Trending position (1-based); draws the big number on the poster. */
  rank?: number;
  /** 0–1 watch progress; draws the bar under the poster. */
  progress?: number;
};

export type HomeRail = {
  id: string;
  title: string;
  seeAllHref: Href;
  cards: readonly SeriesCardModel[];
};

/** `'all'` or one genre — the pill row above the rails. */
export type GenreFilter = 'all' | GenreId;

export type LayoutMetrics = {
  /** ≥ 768 px: top navigation, desktop hero, 7-card rails, footer. */
  isWide: boolean;
  /** Width of the centred content column, or null before the web page hydrates. */
  contentWidth: number | null;
};
