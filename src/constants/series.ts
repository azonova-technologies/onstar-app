import type { PlaybackSpeed } from '@/types/series';
import { Colors, Layout } from '@/constants/theme';

export const SERIES_QUERY_KEY = 'series' as const;

/** URL search param of `/series/[id]` (desktop now-playing episode) and `/player/[id]`. */
export const SERIES_PARAMS = {
  episode: 'ep',
} as const;

/** Range chips hold 30 episodes each (3.1-L). */
export const EPISODE_RANGE_SIZE = 30;

/** Free episodes when Admin hasn't set a number (3.1-B). */
export const DEFAULT_FREE_EPISODES = 4;

/** Most related series the fetch returns (phone rail, Up next). */
export const RELATED_LIMIT = 10;

/** Sample price drawn on the locked card. Display only: payments are production-only. */
export const SAMPLE_EPISODE_PRICE = 60;

export const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [1, 1.25, 1.5, 2, 0.75];

export const PLAYER_SEEK_SECONDS = 5;

export const SERIES_COPY = {
  loading: 'Loading series',
  notFound: 'Series not found',
  errorTitle: 'Couldn’t load this series',
  errorBody: 'Check your connection and try again.',
  retry: 'Try again',
  back: 'Back',
  share: 'Share',
  shareLabel: (title: string) => `Share ${title}`,
  like: 'Like',
  save: 'Save',
  /** Accessible name of the Save button: starts with its visible label (WCAG 2.5.3). */
  saveToMyList: 'Save to My List',
  saveLabel: (title: string) => `Save ${title} to My List`,
  playEpisode: (episode: number) => `Play EP ${episode}`,
  continueEpisode: (episode: number) => `Continue EP ${episode}`,
  more: 'More',
  less: 'Less',
  synopsisToggleLabel: (expanded: boolean) => (expanded ? 'Show less synopsis' : 'Show more synopsis'),
  metaSeparator: ' · ',
  episodesLong: (count: number) => `${count} episodes`,
  nowPlaying: (episode: number, total: number) => `Now playing EP ${episode} of ${total}`,
  completed: 'Completed',
  ongoing: 'Ongoing',
  episodes: 'Episodes',
  allEpisodes: 'All episodes',
  allEpisodesLabel: (showingAll: boolean) => (showingAll ? 'Show episodes by range' : 'Show all episodes'),
  episodeTitle: (episode: number, title: string) => `Episode ${episode} – ${title}`,
  episodeCrumb: (episode: number) => `Episode ${episode}`,
  plotOf: (episode: number) => `Plot of Episode ${episode}`,
  plot: 'Plot',
  likeCount: (count: number | string) => `${count} likes`,
  freeRange: (free: number) => (free === 1 ? 'EP 1 free' : `EP 1–${free} free`),
  freeRangeLabel: (free: number) => (free === 1 ? 'Episode 1 is free' : `Episodes 1 to ${free} are free`),
  rangeGroupLabel: 'Episode range',
  rangeLabel: (start: number, end: number) => (start === end ? `${start}` : `${start}–${end}`),
  episodeKey: (episode: number, state: { isLocked: boolean; isCurrent: boolean }) =>
    [`Episode ${episode}`, state.isLocked ? 'locked' : null, state.isCurrent ? 'now playing' : null]
      .filter((part) => part !== null)
      .join(', '),
  lockedTitle: (episode: number) => `EP ${episode} is locked`,
  lockedBody: (price: number, balance: number) => `${price} coins · your balance ${balance} coins`,
  getCoinsAndUnlock: 'Get coins & unlock',
  goVip: 'Go VIP',
  relatedPhone: 'You may also like',
  relatedDesktop: 'More like this',
  relatedSubtitle: (genre: string, episodes: number) => `${genre} · ${episodes} ${episodes === 1 ? 'ep' : 'eps'}`,
  relatedSpokenSubtitle: (genre: string, episodes: number) => `${genre}, ${episodes} ${episodes === 1 ? 'episode' : 'episodes'}`,
  // Shared "not built yet" messages (3.1-D, H).
  subscriptionSoon: 'Subscription feature is coming soon',
  captionsSoon: 'Captions are coming soon',
  qualitySoon: 'Quality options are coming soon',
  linkCopied: 'Link copied',
  shareFailed: 'Couldn’t share this series.',
} as const;

export const PLAYER_COPY = {
  region: (title: string, episode: number) => `${title}, episode ${episode} player`,
  play: 'Play',
  pause: 'Pause',
  progress: 'Playback position',
  time: (elapsed: string, total: string) => `${elapsed} / ${total}`,
  timeLabel: (elapsed: string, total: string) => `${elapsed} of ${total}`,
  speed: (speed: PlaybackSpeed) => `${speed === 1 || speed === 2 ? speed.toFixed(1) : speed}×`,
  speedLabel: (speed: PlaybackSpeed) => `Playback speed ${speed}×`,
  captions: 'CC',
  captionsLabel: 'Captions, coming soon',
  quality: 'Auto',
  qualityLabel: 'Quality, coming soon',
  /** Settings picked a quality, or Data saver capped it (6.2-D, E): "Quality, 480p, coming soon". */
  qualityValueLabel: (label: string) => `Quality, ${label}, coming soon`,
  fullscreen: 'Full screen',
  previousEpisode: (episode: number) => `‹ EP ${episode}`,
  previousEpisodeLabel: (episode: number) => `Previous episode, EP ${episode}`,
  nextEpisode: (episode: number) => `EP ${episode} ›`,
  nextEpisodeLabel: (episode: number, locked: boolean) => `Next episode, EP ${episode}${locked ? ', locked' : ''}`,
  keyboardHint: 'Keyboard: Space play/pause · ← → seek 5 s · ↑ ↓ previous/next episode',
  cantPlay: 'Couldn’t play this episode',
  /** Development builds only: the temporary local video server (`npm run videos`) isn't reachable. */
  cantPlayDevHint: (baseUrl: string) => `Is the video server running at ${baseUrl}? Start it with: npm run videos`,
  retry: 'Try again',
  title: (title: string, episode: number) => `${title} · EP ${episode}`,
  lockedBody: 'Unlock it to keep watching.',
  playing: 'Playing',
  paused: 'Paused',
} as const;

export const SERIES_TIMING = {
  /** How long a coming-soon / share toast stays up (3.1-E). */
  toastMs: 3000,
  /** Playhead updates per second ≈ 1 / this. */
  progressIntervalSeconds: 0.25,
} as const;

export const SERIES_LAYOUT = {
  minTouchTarget: Layout.minTouchTarget,
  /** Phone cover: width × this = height (wireframe 3.1). */
  coverAspect: 0.68,
  coverButtonSize: Layout.minTouchTarget,
  phoneColumns: 6,
  keyGap: 8,
  desktopKeyGap: 6,
  keyRadius: 14,
  keyFontSize: 15,
  titleFontSize: 24,
  wideTitleFontSize: 32,
  metaFontSize: 14,
  bodyFontSize: 15,
  sectionTitleFontSize: 18,
  smallFontSize: 13,
  sectionGap: 16,
  /** Desktop episode page (ReelShort-style): back · tall 9:16 player · details panel. */
  columnGap: 24,
  panelMinWidth: 300,
  panelMaxWidth: 400,
  /** Share of the column the details panel takes, between the two limits above. */
  panelFraction: 0.3,
  /** Player height = window − top bar − this (top and bottom breathing room). */
  playerViewportRoom: 32,
  playerMinHeight: 360,
  /** Episode grid in the panel: square tiles in 6 columns. */
  panelColumns: 6,
  panelTitleFontSize: 24,
  actionCountFontSize: 13,
  playingIconSize: 10,
  phoneRailVisible: 3.2,
  buttonRadius: 10,
  playButtonHeight: 52,
  controlBarHeight: 48,
  controlButtonMinWidth: 44,
  progressHeight: 4,
  progressHitHeight: 24,
  lockIconSize: 12,
  toastBottom: 32,
} as const;

/** Colours over video, from the theme tokens (as For You). */
export const PLAYER_COLORS = {
  stage: Colors.dark.background,
  bar: Colors.dark.videoControlBg,
  text: Colors.dark.onVideo,
  /** Filled controls on the video (centre play, Unlock, Up next buttons): the brand accent, as on Home. */
  accent: Colors.dark.accent,
  onAccent: Colors.dark.onAccent,
  /** Played part of the progress bar. */
  progress: Colors.dark.accentText,
  textSecondary: Colors.dark.onVideoMuted,
  track: Colors.dark.videoTrack,
  border: Colors.dark.videoBorder,
  toast: Colors.dark.toast,
} as const;
