import type { Href } from 'expo-router';

import type { Series } from '@/types/home';

/** What the saves store keeps per saved series, next to `savedIds` (5.1-A). */
export type SavedSeriesMeta = {
  /** ISO time of the save; My List is newest first. */
  savedAt: string;
  /**
   * Released episodes the viewer knew about: set on save, and again when they open the series
   * from My List. More released since, after watching all of these → "New EPs" (5.1-D).
   * Missing on saves made before 5.1.
   */
  seenReleasedCount?: number;
};

export type MyListStatus =
  | { kind: 'inProgress'; episode: number; total: number }
  | { kind: 'notStarted' }
  | { kind: 'newEpisodes'; firstNew: number }
  | { kind: 'finished' };

/** Where a tap goes (5.1-G). `playable` false = the Player opens on a locked episode → Unlock sheet. */
export type MyListTarget = {
  href: Href;
  /** Episode the Player opens on, or null for the Series page. */
  episode: number | null;
  playable: boolean;
};

export type MyListItem = {
  series: Series;
  status: MyListStatus;
  /** 0–1: furthest / planned total (5.1-F). */
  progress: number;
  target: MyListTarget;
  savedAt: string;
};

/** The viewer's progress for one series, as the rules need it (a merged Continue-watching item fits). */
export type MyListProgress = {
  episodeNumber: number;
  positionSeconds: number;
  durationSeconds: number;
  furthestEpisodeNumber: number;
};

/** My List tabs: Saved, Liked and History (all three, per the 2026-12-09 rework decision; supersedes R20's "no History"). */
export type MyListTab = 'saved' | 'liked' | 'history';
