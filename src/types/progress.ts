/** What the player reports for one save (3.2 §1.4). The shape the API's upsert takes. */
export type SaveWatchProgressInput = {
  seriesId: string;
  episodeNumber: number;
  positionSeconds: number;
  /** 0 while the episode's length isn't known yet. */
  durationSeconds: number;
};

/** One saved record per series (AsyncStorage today, `watch_progress` later). */
export type WatchProgressRecord = {
  episodeNumber: number;
  positionSeconds: number;
  durationSeconds: number;
  /** ISO time of the save; Continue watching is newest first. */
  updatedAt: string;
  /**
   * The furthest episode this viewer has reached. The lock rule's "unlocked through" uses it, so
   * going back to EP 3 doesn't lock EP 5–12 again (3.2-F).
   */
  furthestEpisodeNumber: number;
};

export type WatchProgressMap = Readonly<Record<string, WatchProgressRecord>>;

/**
 * Series removed from History (5.2-E): id → ISO time of the removal. Only a marker: the progress
 * record (resume, unlocks, My List status) stays. The next save of that series clears it.
 */
export type HistoryHiddenMap = Readonly<Record<string, string>>;
