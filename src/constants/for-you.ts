import { Colors, Layout, Scrims } from '@/constants/theme';
export const FOR_YOU_COPY = {
  title: 'For You',
  /** Desktop page: the round back button beside the player, as on the Series page. */
  backHome: 'Back to Home',
  loading: 'Loading For You',
  errorTitle: 'Couldn’t load For You',
  errorBody: 'Check your connection and try again.',
  retry: 'Try again',
  emptyFeed: 'Nothing to watch yet. Check back soon.',
  loadingMore: 'Loading more series',
  loadMoreFailed: 'Couldn’t load more series.',
  endTitle: 'You’re all caught up',
  endBody: 'You’ve seen every series picked for you.',
  backToHome: 'Back to Home',
  startOver: 'Start over',
  episodeLabel: (episode: number) => `EP ${episode}`,
  metaSeparator: ' · ',
  watchFullSeries: 'Watch full series',
  watchFullSeriesLabel: (title: string) => `Watch full series: ${title}`,
  like: 'Like',
  likeLabel: (count: string) => `Like, ${count} likes`,
  save: 'Save',
  saved: 'Saved',
  saveLabel: (title: string) => `Save ${title} to My List`,
  episodes: 'Episodes',
  episodesLabel: (title: string) => `Episodes of ${title}`,
  share: 'Share',
  shareLabel: (title: string) => `Share ${title}`,
  shareMessage: (title: string, url: string) => `Watch “${title}” on OnStar TV: ${url}`,
  linkCopied: 'Link copied',
  shareFailed: 'Couldn’t share this series.',
  play: 'Play',
  pause: 'Pause',
  playing: 'Playing',
  paused: 'Paused',
  mute: 'Mute',
  unmute: 'Unmute',
  tapToUnmute: 'Tap to unmute',
  liked: 'Liked',
  next: 'Next series',
  previous: 'Previous series',
  progressLabel: 'Playback position',
  cantPlay: 'This video can’t play here.',
  keyboardHint: 'Keyboard: ↑ ↓ previous / next · Space play / pause · M mute · L like',
  seriesPosition: (position: number, total: number) => `Series ${position} of ${total}`,
} as const;

/** Prefix of every For You query key, so `invalidateQueries({ queryKey: ['for-you-feed'] })` hits them all. */
export const FOR_YOU_FEED_QUERY_KEY = ['for-you-feed'] as const;

export const FOR_YOU_FEED = {
  /** Mock page size; the real API decides its own. */
  pageSize: 5,
  /** Fetch the next page when this many cards (or fewer) are left. */
  loadMoreThreshold: 3,
  /** Wireframe: "Preload the next 2 videos so swipes start instantly". */
  preloadAhead: 2,
  /** Keep the previous card's player warm for a quick swipe back. */
  keepBehind: 1,
} as const;

export const FOR_YOU_TIMING = {
  /** A second tap within this window is a double tap (like); otherwise it's a single tap (pause). */
  doubleTapMs: 250,
  /** Play / pause flash in the middle of the video. */
  indicatorMs: 700,
  /** Heart burst after a double tap. */
  heartBurstMs: 800,
  /** "Link copied" message. */
  toastMs: 2500,
  /** One wheel / trackpad gesture moves one card; ignore the rest of it for this long. */
  wheelCooldownMs: 700,
  /** Longest a key / Start over scroll is expected to take before scroll events count as swipes again. */
  programmaticScrollMs: 1000,
  /** Playhead updates per second ≈ 1 / this. */
  progressIntervalSeconds: 0.25,
} as const;

/** Wheel distance (px) that counts as "move one card". */
export const FOR_YOU_WHEEL_THRESHOLD = 40;

/** Colours over video. They come from the theme tokens and never change with the page. */
export const FOR_YOU_COLORS = {
  stage: Colors.dark.background,
  tile: Colors.dark.backgroundElement,
  text: Colors.dark.onVideo,
  textSecondary: Colors.dark.onVideoMuted,
  /** Gradient stops, top to bottom: keeps white text readable over bright frames. */
  bottomScrim: Scrims.videoBottom,
  topScrim: Scrims.videoTop,
  track: Colors.dark.videoTrack,
  fill: Colors.dark.onVideo,
  primaryButton: Colors.dark.onVideo,
  primaryButtonText: Colors.dark.onLight,
  chip: Colors.dark.videoControlBg,
  liked: Colors.dark.like,
  textShadow: Colors.dark.textShadow,
} as const;

export const FOR_YOU_LAYOUT = {
  titleFontSize: 17,
  seriesTitleFontSize: 20,
  wideSeriesTitleFontSize: 22,
  metaFontSize: 13,
  hookFontSize: 14,
  railLabelFontSize: 12,
  railIconSize: 30,
  railGap: 18,
  overlayGutter: 16,
  /** Keeps the title and hook clear of the action rail. */
  overlayRightInset: 76,
  progressHeight: 3,
  buttonRadius: 10,
  minTouchTarget: Layout.minTouchTarget,
  indicatorSize: 72,
  heartBurstSize: 110,
  /** Desktop: card height = stage height minus this (top + bottom room). */
  wideVerticalRoom: 96,
  wideMaxCardHeight: 820,
  wideMinCardHeight: 360,
  wideStageGap: 24,
  aspectRatio: 9 / 16,
  hintFontSize: 12,
} as const;
