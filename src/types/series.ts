import type { Episode, Series } from '@/types/home';

export type SeriesDetailRequest = {
  seriesId: string;
};

/** Where this viewer is in the series: saved by the Player (3.2), else the sample Continue watching. */
export type SeriesProgress = {
  episodeNumber: number;
  /** Second to resume `episodeNumber` at (0 = start). */
  positionSeconds: number;
  /** 0 while unknown. */
  durationSeconds: number;
  /** Furthest episode reached; the lock rule's "unlocked through" (3.2-F). Optional so older callers still fit. */
  furthestEpisodeNumber?: number;
};

/** One released episode, with this viewer's lock state already worked out (3.1-C). */
export type SeriesEpisode = Episode &
  EpisodeDetails & {
    isLocked: boolean;
  };

/**
 * Per-episode extras (3.5-K). Optional so older callers and fixtures still fit; the API sends
 * null when an episode has none. Supabase: `episodes.cliffhanger`, `episodes.thumbnail_url`.
 */
export type EpisodeDetails = {
  /** One line for the Up next card, e.g. "He tears up the contract in front of everyone." */
  cliffhanger?: string | null;
  /** 9:16 still. Missing → the series poster → the themed tile. */
  thumbnailUrl?: string | null;
  /** Cloudflare Stream video id (`episodes.stream_uid`). Sample episodes have none. */
  streamUid?: string | null;
  /** Length in seconds (`episodes.duration_seconds`), when known. */
  durationSeconds?: number | null;
};

/** Everything the Series page needs in one payload: the shape a future `/series/:id` API returns (3.1-A). */
export type SeriesDetail = {
  series: Series;
  /** Released episodes, 1…`releasedEpisodeCount`. */
  episodes: readonly SeriesEpisode[];
  /** Null for a viewer who hasn't started the series. */
  progress: SeriesProgress | null;
  /** "You may also like" / "More like this", best match first (3.1-O). */
  related: readonly Series[];
};

/** A range chip above the episode keys: "1–30", "31–45" (3.1-L). */
export type EpisodeRange = {
  /** 1-based, inclusive. */
  start: number;
  end: number;
  label: string;
};

/** Desktop player speeds, in the order the speed button cycles them (3.1-H). */
export type PlaybackSpeed = 1 | 1.25 | 1.5 | 2 | 0.75;

/** What a key press asks the desktop player to do (3.1-I). */
export type PlayerKeyAction = 'togglePlay' | 'seekBack' | 'seekForward' | 'previousEpisode' | 'nextEpisode';

/** Where keyboard focus is, as far as the player shortcuts care. */
export type PlayerFocus =
  /** Nothing focused (the page body). */
  | 'body'
  /** The player region itself, or a non-button inside it (the progress slider). */
  | 'player'
  /** A button inside the player region (Space presses it, so the shortcut leaves Space alone). */
  | 'playerButton'
  /** Any chip, link, button or field elsewhere on the page. */
  | 'outside';
