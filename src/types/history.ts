import type { MyListTarget } from '@/types/my-list';
import type { Series } from '@/types/home';

/** One History row (5.2): one per series, newest first. */
export type HistoryItem = {
  series: Series;
  /** The resume episode (5.2-B), the one a tap plays. */
  episode: number;
  /** ISO time of the last save; null when unknown (sorted last, no time shown). */
  watchedAt: string | null;
  /** 5.1-E's rule: completed series, last episode watched to the end. Meta says "Finished". */
  finished: boolean;
  /** 0–1: furthest / planned total, full when finished (5.2-C = 5.1-F). */
  progress: number;
  /** Row and ▶ (5.2-D = 5.1-G). */
  target: MyListTarget;
};

/** "2 h ago" on screen, "2 hours ago" for screen readers. `date` marks the dated form ("12 Oct"). */
export type RelativeTime = { short: string; long: string; date: boolean };

/** Where a swipe ends (5.2-E). */
export type SwipeOutcome = 'open' | 'close' | 'remove';

export type HistoryKeyAction = 'remove' | 'closeSwipe' | null;
