export const STORAGE_KEYS = {
  hasSeenOnboarding: 'onstar.hasSeenOnboarding',
  /** For You likes, kept on the device until a likes table exists. */
  likedSeries: 'onstar.likedSeries',
  /** Search (2.3) recent queries, newest first, on this device only. */
  recentSearches: 'onstar.recentSearches',
} as const;

export const STORAGE_FLAG_TRUE = 'true';
