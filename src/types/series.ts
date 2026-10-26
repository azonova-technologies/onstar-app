import type { Episode, Series } from '@/types/home';

export type SeriesDetailRequest = {
  seriesId: string;
};

/** Where this viewer is in the series (Home's Continue watching). Read only in 3.1; the Player saves it (3.2). */
export type SeriesProgress = {
  episodeNumber: number;
};

/** One released episode, with this viewer's lock state already worked out (3.1-C). */
export type SeriesEpisode = Episode & {
  isLocked: boolean;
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
