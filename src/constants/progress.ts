/** Watch progress (3.2 §1.4): when it's saved and what counts as finished. */
export const PROGRESS_RULES = {
  /** Wireframe 3.2: "Saves progress every 5 s". */
  saveIntervalMs: 5000,
  /** An episode watched to at least this fraction is finished (3.2-E)… */
  finishedFraction: 0.95,
  /** …or one this close to the end, in seconds. */
  finishedTailSeconds: 2,
  /** A different episode only replaces the saved one after this many seconds (quick-swipe guard, 3.2-E). */
  quickStartSeconds: 2,
  /** Resuming this close to the end (or past it) starts the episode over (3.2-E). */
  resumeTailSeconds: 2,
  /** Smaller moves than this don't count as "the position changed". */
  minChangeSeconds: 0.5,
} as const;

/** What made the saver write: decides whether open screens refetch now or only go stale. */
export type ProgressSaveReason = 'interval' | 'pause' | 'seek' | 'episode' | 'end' | 'leave' | 'background';

/** Reasons after which Series / Home refetch at once (otherwise they're only marked stale, so the player doesn't re-render every 5 s). */
export const PROGRESS_REFETCH_REASONS: readonly ProgressSaveReason[] = ['episode', 'end', 'leave'];
