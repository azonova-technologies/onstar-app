import type { Href } from 'expo-router';

import type { Series } from '@/types/home';

/**
 * Notification kinds (5.3-D). `newEpisodes` and `seriesComplete` are worked out from My List;
 * `vipRenewal` is sample-only until payments exist; `rewardsReminder` is defined for Settings 6.2
 * ("Rewards reminders") and has no rows yet.
 */
export type NotificationType = 'newEpisodes' | 'seriesComplete' | 'vipRenewal' | 'rewardsReminder';

/** One stored notification (`onstar.notifications`). Kept once found, so `markSeen` can't erase it (5.3-A). */
export type StoredNotification = {
  /** Stable: `new-eps:<seriesId>:<released>`, `series-complete:<seriesId>`, `vip-renewal:<key>` (5.3-F). */
  id: string;
  type: NotificationType;
  seriesId?: string;
  /** New episodes: the first and last new episode ("EP 61–70"). */
  fromEpisode?: number;
  toEpisode?: number;
  /** ISO time it was found (or the sample time). Orders the list; drives "2 h ago". */
  createdAt: string;
  /** ISO time it was read; null while unread. */
  readAt: string | null;
};

export type NotificationMap = Readonly<Record<string, StoredNotification>>;

/** Where a row goes (5.3-E). */
export type NotificationTarget =
  | {
      kind: 'route';
      href: Href;
      /** Opening it also marks the series' released episodes as seen for My List (5.1-D). */
      markSeen: { seriesId: string; releasedEpisodeCount: number } | null;
    }
  | { kind: 'toast'; message: string };

/** One row on screen. */
export type NotificationItem = {
  notification: StoredNotification;
  /** Null for rows not tied to a series (VIP). */
  series: Series | null;
  unread: boolean;
  /** "New episodes" (bold). */
  lead: string;
  /** "Monsoon Hearts EP 61–70 are out". */
  body: string;
  /** "Monsoon Hearts episodes 61 to 70 are out", for screen readers. */
  spokenBody: string;
  target: NotificationTarget;
};
