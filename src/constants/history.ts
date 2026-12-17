import { Colors, Layout } from '@/constants/theme';
/** History (5.2): the second My List segment. */

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

export const HISTORY_COPY = {
  clear: 'Clear',
  clearLabel: 'Clear watch history',
  listLabel: 'Watch history',
  loading: 'Loading watch history',
  // Meta line (wireframe 5.2): "EP 12 · 2 h ago".
  separator: ' · ',
  episode: (episode: number) => `EP ${episode}`,
  episodeLong: (episode: number) => `episode ${episode}`,
  finished: 'Finished',
  finishedLong: 'finished',
  justNow: 'Just now',
  justNowLong: 'just now',
  minutesAgo: (count: number) => `${count} min ago`,
  minutesAgoLong: (count: number) => `${count} ${plural(count, 'minute', 'minutes')} ago`,
  hoursAgo: (count: number) => `${count} h ago`,
  hoursAgoLong: (count: number) => `${count} ${plural(count, 'hour', 'hours')} ago`,
  yesterday: 'Yesterday',
  yesterdayLong: 'yesterday',
  daysAgo: (count: number) => `${count} days ago`,
  daysAgoLong: (count: number) => `${count} days ago`,
  watched: (when: string) => `watched ${when}`,
  watchedOn: (date: string) => `watched on ${date}`,
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  monthsLong: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  // Row names.
  resume: 'Resume.',
  openSeries: 'Open series.',
  // Remove (5.2-E, F).
  removeAction: 'Remove from history',
  removeButtonLabel: (title: string) => `Remove ${title} from history`,
  remove: 'Remove',
  removed: 'Removed from history',
  cleared: 'History cleared',
  restored: 'Put back',
  undo: 'Undo',
  undoRemoveLabel: 'Undo, put it back in history',
  undoClearLabel: 'Undo, put your history back',
  // Empty state (5.2-H).
  emptyTitle: 'No watch history yet',
  emptyBody: 'Episodes you watch show up here.',
  goHome: 'Go to Home',
} as const;

export const HISTORY_TIMING = {
  /** Undo after Remove / Clear (5.2-E, G), as 5.1-H. */
  undoMs: 5000,
  /** "N min ago" stays current while History is open. */
  clockTickMs: 60_000,
  /** Swipe settle (0 with Reduce Motion). */
  snapMs: 180,
  /** Web fires a click when a drag ends; presses this soon after a swipe are ignored. */
  swipeClickGuardMs: 350,
} as const;

/** Swipe-to-remove action (white on the fill is 5.9 : 1). */
export const HISTORY_COLORS = {
  remove: Colors.dark.dangerFill,
  removeText: Colors.dark.onVideo,
} as const;

export const HISTORY_LAYOUT = {
  rowHeight: 124,
  /** Desktop row height = grid poster height + this legacy slack (kept as the row's vertical padding). */
  wideRowHeight: 128,
  /** 9:16 legacy thumbnails. Rows now draw the grid card size (passed in by the list); these only
      remain as the baseline the rows' vertical slack is measured from. */
  thumbWidth: 56,
  thumbHeight: 100,
  wideThumbHeight: 114,
  thumbRadius: 6,
  rowGap: 12,
  titleFontSize: 16,
  metaFontSize: 13,
  barHeight: 3,
  /** Desktop (5.2-K): the list doesn't stretch across the 960 px column. */
  wideMaxWidth: 720,
  widePaddingHorizontal: 12,
  playTarget: 44,
  playGlyph: 14,
  minTouchTarget: Layout.minTouchTarget,
  // Swipe (5.2-E).
  actionWidth: 88,
  /** Release past this share of the row width → removed at once. */
  fullSwipeFraction: 0.5,
  /** Horizontal travel before the row takes the gesture. */
  dragSlop: 8,
  /** A left flick at least this fast (px/ms) opens the action even short of 88 px. */
  flickVelocity: 0.5,
  removeIconSize: 18,
  emptyIconSize: 48,
} as const;
