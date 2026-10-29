export const STORAGE_KEYS = {
  hasSeenOnboarding: 'onstar.hasSeenOnboarding',
  /** For You likes, kept on the device until a likes table exists. */
  likedSeries: 'onstar.likedSeries',
  /** Saved series (For You Save, Series page bookmark / My List), on this device until a My List table exists. */
  savedSeries: 'onstar.savedSeries',
  /** Search (2.3) recent queries, newest first, on this device only. */
  recentSearches: 'onstar.recentSearches',
  /** Player (3.2) watch progress, one record per series, on this device until a `watch_progress` table exists. */
  watchProgress: 'onstar.watchProgress',
  /** Notifications (5.3) and their read state, on this device until a `notifications` table exists. */
  notifications: 'onstar.notifications',
} as const;

export const STORAGE_FLAG_TRUE = 'true';
