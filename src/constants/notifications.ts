import { Colors, Layout } from '@/constants/theme';
/** Notifications (5.3): opened from the bell on Profile (6.1). */

export const NOTIFICATIONS_COPY = {
  title: 'Notifications',
  back: 'Back',
  markAllRead: 'Mark all read',
  markAllReadLabel: 'Mark all notifications as read',
  allRead: 'All notifications marked as read',
  listLabel: 'Notifications',
  loading: 'Loading notifications',
  separator: ' — ',
  unread: 'Unread.',
  // Leads and bodies (wireframe 5.3, 5.3-D).
  newEpisodesLead: 'New episodes',
  newEpisodesRange: (title: string, from: number, to: number) => `${title} EP ${from}–${to} are out`,
  newEpisodesSingle: (title: string, episode: number) => `${title} EP ${episode} is out`,
  newEpisodesRangeLong: (title: string, from: number, to: number) => `${title} episodes ${from} to ${to} are out`,
  newEpisodesSingleLong: (title: string, episode: number) => `${title} episode ${episode} is out`,
  seriesCompleteLead: 'Series complete',
  seriesComplete: (title: string) => `${title} in your list has all episodes`,
  vipRenewalLead: 'VIP renews tomorrow',
  vipRenewal: 'manage in your store account',
  rewardsReminderLead: 'Rewards',
  rewardsReminder: 'your daily check-in is waiting',
  // Bell (5.3-K).
  bellLabel: 'Notifications',
  bellLabelUnread: (count: number) => `Notifications, ${count} unread`,
  // Empty state (5.3-N).
  emptyTitle: 'No notifications yet',
  emptyBody: 'New episodes and updates for series in your list show up here.',
  goHome: 'Go to Home',
  // Desktop breadcrumb (5.3-P).
  profile: 'Profile',
} as const;

export const NOTIFICATIONS_LIMITS = {
  /** Newest rows kept (5.3-I). */
  maxItems: 50,
  /** Rows older than this are dropped when new rows are written (5.3-I). */
  maxAgeDays: 90,
  /** Ids of dropped rows, so a condition that still holds isn't announced again (5.3-R). */
  maxRetiredIds: 200,
} as const;

export const NOTIFICATIONS_TIMING = {
  /** "N min ago" stays current while the screen is open (5.2-B). */
  clockTickMs: 60_000,
} as const;

/** Bell badge; the same in light and dark (the bell's name carries the count, so colour isn't the only cue). */
export const NOTIFICATIONS_COLORS = {
  badge: Colors.dark.dangerFill,
} as const;

export const NOTIFICATIONS_LAYOUT = {
  headerHeight: 56,
  titleFontSize: 18,
  wideTitleFontSize: 32,
  headerActionFontSize: 15,
  minTouchTarget: Layout.minTouchTarget,
  /** Rows: dot column, then the text. */
  rowPaddingVertical: 16,
  dotColumn: 24,
  dotSize: 8,
  bodyFontSize: 16,
  bodyLineHeight: 22,
  timeFontSize: 13,
  /** Desktop (5.3-P): as History (5.2-K). */
  wideMaxWidth: 720,
  widePaddingHorizontal: 12,
  emptyIconSize: 48,
  emptyTitleFontSize: 20,
  emptyBodyFontSize: 15,
  emptyButtonMaxWidth: 320,
  // Bell.
  bellSize: Layout.minTouchTarget,
  bellIconSize: 24,
  badgeSize: 10,
} as const;
