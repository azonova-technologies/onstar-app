import { MY_LIST_COPY } from '@/constants/my-list';
import { playerHref, resumeHref, seriesHref } from '@/constants/routes';
import { isEpisodeFinished } from '@/features/progress/watch-progress-rules';
import { freeEpisodesOf, isEpisodeLocked, unlockedThrough } from '@/features/series/series-detail';
import type { ContinueWatchingItem, Series } from '@/types/home';
import type { MyListItem, MyListProgress, MyListStatus, MyListTarget, SavedSeriesMeta } from '@/types/my-list';

/**
 * My List rules (5.1). Pure: no React, no storage. The hook feeds in the saves store, the
 * catalogue and the merged watch progress (the same merge Continue watching uses).
 */

/** A merged Continue-watching item → the progress the rules need. */
export function progressFromItem(item: ContinueWatchingItem | undefined): MyListProgress | null {
  if (!item) return null;
  return {
    episodeNumber: item.lastWatched.number,
    positionSeconds: item.positionSeconds ?? 0,
    durationSeconds: item.durationSeconds ?? 0,
    furthestEpisodeNumber: Math.max(item.lastWatched.number, item.furthestEpisodeNumber ?? 0),
  };
}

const finishedAt = (progress: MyListProgress, episode: number) =>
  progress.episodeNumber === episode && isEpisodeFinished(progress.positionSeconds, progress.durationSeconds);

/**
 * One status per saved series (5.1-B…E):
 * - no progress → Not started;
 * - completed, last episode watched to the end → Finished;
 * - ongoing, every episode the viewer knew about watched to the end, and more out since → New EPs;
 * - otherwise → EP N / Total, N = the episode a tap resumes.
 */
export function myListStatus(series: Series, progress: MyListProgress | null, seenReleasedCount?: number): MyListStatus {
  if (!progress) return { kind: 'notStarted' };
  const released = series.releasedEpisodeCount;
  if (series.status === 'completed' && released > 0 && finishedAt(progress, released)) return { kind: 'finished' };
  const seen = seenReleasedCount ?? 0;
  if (
    series.status === 'ongoing' &&
    seen > 0 &&
    released > seen &&
    progress.furthestEpisodeNumber === seen &&
    finishedAt(progress, seen)
  ) {
    return { kind: 'newEpisodes', firstNew: seen + 1 };
  }
  return { kind: 'inProgress', episode: progress.episodeNumber, total: series.episodeCount };
}

/** The bar under the poster (5.1-F): furthest episode / planned total; full when finished. */
export function myListProgressFraction(series: Series, progress: MyListProgress | null, status: MyListStatus): number {
  if (status.kind === 'finished') return 1;
  if (!progress || series.episodeCount <= 0) return 0;
  return Math.min(1, Math.max(0, progress.furthestEpisodeNumber / series.episodeCount));
}

/**
 * Where a tap goes (5.1-G). In progress resumes exactly like Continue watching (`resumeHref`);
 * a locked episode still opens the Player, which shows the Unlock sheet (3.2).
 */
export function myListTarget(series: Series, progress: MyListProgress | null, status: MyListStatus): MyListTarget {
  const isOpen = (episode: number) => !isEpisodeLocked(episode, freeEpisodesOf(series), unlockedThrough(progress));
  switch (status.kind) {
    case 'finished':
      return { href: seriesHref(series.id), episode: null, playable: true };
    case 'notStarted':
      return { href: playerHref(series.id, 1), episode: 1, playable: isOpen(1) };
    case 'newEpisodes':
      return { href: playerHref(series.id, status.firstNew), episode: status.firstNew, playable: isOpen(status.firstNew) };
    case 'inProgress':
      return { href: resumeHref(series.id), episode: status.episode, playable: isOpen(status.episode) };
  }
}

const timeOf = (iso: string) => {
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
};

type BuildInput = {
  savedIds: Readonly<Record<string, true>>;
  savedMeta: Readonly<Record<string, SavedSeriesMeta>>;
  catalogue: readonly Series[];
  /** Merged Continue watching (sample + this device), as Home and the Series page see it. */
  progress: readonly ContinueWatchingItem[];
};

/** The grid: saved series newest first (5.1-A); ids missing from the catalogue are skipped. */
export function buildMyList({ savedIds, savedMeta, catalogue, progress }: BuildInput): MyListItem[] {
  const items: MyListItem[] = [];
  for (const id of Object.keys(savedIds)) {
    const series = catalogue.find((candidate) => candidate.id === id);
    if (!series) continue;
    const record = progressFromItem(progress.find((item) => item.series.id === id));
    const meta = savedMeta[id];
    const status = myListStatus(series, record, meta?.seenReleasedCount);
    items.push({
      series,
      status,
      progress: myListProgressFraction(series, record, status),
      target: myListTarget(series, record, status),
      savedAt: meta?.savedAt ?? new Date(0).toISOString(),
    });
  }
  // Stable sort: equal times keep the order they were saved in.
  return items.sort((a, b) => timeOf(b.savedAt) - timeOf(a.savedAt));
}

/** The line under the title (wireframe 5.1). */
export function statusLine(status: MyListStatus): string {
  switch (status.kind) {
    case 'inProgress':
      return MY_LIST_COPY.episodeProgress(status.episode, status.total);
    case 'notStarted':
      return MY_LIST_COPY.notStarted;
    case 'newEpisodes':
      return MY_LIST_COPY.newEpisodes;
    case 'finished':
      return MY_LIST_COPY.finished;
  }
}

function spokenStatus(status: MyListStatus): string {
  switch (status.kind) {
    case 'inProgress':
      return MY_LIST_COPY.episodeProgressLong(status.episode, status.total);
    case 'notStarted':
      return MY_LIST_COPY.notStartedLong;
    case 'newEpisodes':
      return MY_LIST_COPY.newEpisodesLong;
    case 'finished':
      return MY_LIST_COPY.finishedLong;
  }
}

/**
 * One name per card: "The CEO's Secret Bride, episode 12 of 60. Resume." / "…, not started".
 * In Edit mode the card is a checkbox, so the action word is left out.
 */
export function cardName(item: Pick<MyListItem, 'series' | 'status'>, editing: boolean): string {
  const base = `${item.series.title}, ${spokenStatus(item.status)}`;
  if (editing || item.status.kind !== 'inProgress') return base;
  return `${base}. ${MY_LIST_COPY.resume}`;
}

// ── Selection (5.1-H) ────────────────────────────────────────────────────────

export type Selection = readonly string[];

export function toggleSelection(selection: Selection, id: string): Selection {
  return selection.includes(id) ? selection.filter((selected) => selected !== id) : [...selection, id];
}

/** Select all, or clear when everything is already selected. */
export function toggleSelectAll(selection: Selection, items: readonly Pick<MyListItem, 'series'>[]): Selection {
  return isAllSelected(selection, items) ? [] : items.map((item) => item.series.id);
}

export function isAllSelected(selection: Selection, items: readonly Pick<MyListItem, 'series'>[]): boolean {
  return items.length > 0 && items.every((item) => selection.includes(item.series.id));
}

/** Drops ids no longer in the list (unsaved elsewhere while editing). */
export function pruneSelection(selection: Selection, items: readonly Pick<MyListItem, 'series'>[]): Selection {
  const next = selection.filter((id) => items.some((item) => item.series.id === id));
  return next.length === selection.length ? selection : next;
}

/** Selected ids in grid order (so "removed" reads in the order the viewer sees). */
export function selectedInOrder(selection: Selection, items: readonly Pick<MyListItem, 'series'>[]): string[] {
  return items.map((item) => item.series.id).filter((id) => selection.includes(id));
}

/** After a removal, focus goes to the first card left, or null → the empty state (5.1 §4). */
export function focusAfterRemoval(items: readonly Pick<MyListItem, 'series'>[], removed: readonly string[]): string | null {
  return items.find((item) => !removed.includes(item.series.id))?.series.id ?? null;
}

export function isMyListEmpty(items: readonly unknown[]): boolean {
  return items.length === 0;
}

/** Web keys: Escape leaves Edit mode. Nothing else is taken over. */
export function myListKeyAction(key: string, editing: boolean): 'exitEdit' | null {
  return editing && key === 'Escape' ? 'exitEdit' : null;
}
