import type { Episode, Series } from '@/types/home';
import type { GenreId, LanguageId } from '@/types/taste-picker';

/** A remote URL, or a bundled file (`require('…mp4')`, sample data only). */
export type VideoAsset = string | number;

/**
 * How an episode can be played. The video host (Cloudflare Stream) gives an HLS playlist;
 * the MP4 is the fallback for browsers that can play neither HLS nor hls.js.
 */
export type EpisodeVideoSource = {
  hlsUrl: string | null;
  mp4Url: VideoAsset | null;
};

/** Episode 1 as the feed needs it: what to play and what to show until the first frame. */
export type FeedEpisode = Episode & {
  source: EpisodeVideoSource;
  /** Thumbnail from the video host; null draws a dark tile. */
  posterUrl: string | null;
  durationSeconds: number;
};

export type ForYouItem = {
  series: Series;
  episode: FeedEpisode;
};

/** One page of the feed — the shape a future `/for-you?cursor=` API returns. */
export type ForYouPage = {
  items: readonly ForYouItem[];
  /** Pass back to get the next page; null when the feed has ended. */
  nextCursor: string | null;
};

export type FeedPreferences = {
  /** Saved genres; empty = no genre ordering. */
  genres: readonly GenreId[];
  /** Saved languages; empty = no language filter. */
  languages: readonly LanguageId[];
};

/** What the current platform can play. */
export type VideoCapabilities = {
  /** iOS, Android, Safari (and newer Chrome builds) play `.m3u8` directly. */
  nativeHls: boolean;
  /** Browser has Media Source Extensions, so hls.js can play HLS. */
  hlsJs: boolean;
};

/** The one source a card will actually play. */
export type PlayableSource =
  | { kind: 'native-hls'; uri: string }
  | { kind: 'hls-js'; uri: string }
  | { kind: 'file'; asset: VideoAsset };

/**
 * The user's choice for the active card. `auto` = follow autoplay (off with reduced motion).
 * Reset to `auto` each time a new card becomes active.
 */
export type PlayIntent = 'auto' | 'playing' | 'paused';

/** Extra page below the last card. */
export type FeedFooterState = 'loading-more' | 'load-more-failed' | 'end';

export type FeedKeyAction = 'next' | 'previous' | 'toggle-play' | 'toggle-mute' | 'like';

/** Shared with Profile's Share OnStar (6.1); defined in `types/share`. */
export type { ShareResult } from '@/types/share';

/** Same props on iOS / Android (expo-video) and web (`<video>` + hls.js). */
export type FeedVideoProps = {
  source: EpisodeVideoSource;
  /** Becoming active restarts the episode from 0. */
  isActive: boolean;
  shouldPlay: boolean;
  muted: boolean;
  onFirstFrame: () => void;
  /** 0–1 position of the playhead. */
  onProgress: (fraction: number) => void;
  onPlayingChange: (isPlaying: boolean) => void;
  /** Web only: the browser refused to start with sound. */
  onAutoplayBlocked: () => void;
  onError: () => void;
};
