import { HISTORY_COPY, HISTORY_LAYOUT } from '@/constants/history';
import { myListProgressFraction, myListStatus, myListTarget, progressFromItem } from '@/features/my-list/my-list';
import type { HistoryItem, HistoryKeyAction, RelativeTime, SwipeOutcome } from '@/types/history';
import type { ContinueWatchingItem } from '@/types/home';
import type { MyListTab } from '@/types/my-list';
import type { HistoryHiddenMap } from '@/types/progress';

/**
 * History rules (5.2). Pure: no React, no storage. The hook feeds in Home's merged Continue
 * watching (one entry per series, sample + this device) and the removal markers.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const timeOf = (iso: string | null | undefined) => {
  const parsed = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : null;
};

const startOfDay = (time: number) => {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

/**
 * 5.2-B, local time: < 1 min "Just now" (future times too) · < 60 min "N min ago" · < 24 h "N h ago"
 * · the calendar day before "Yesterday" · 2–6 days back "N days ago" · older "12 Oct" (+ year when
 * not this year). Null when the time is unknown.
 */
export function relativeTime(iso: string | null | undefined, now: Date): RelativeTime | null {
  const time = timeOf(iso);
  if (time === null) return null;
  const age = now.getTime() - time;
  if (age < MINUTE) return { short: HISTORY_COPY.justNow, long: HISTORY_COPY.justNowLong, date: false };
  if (age < HOUR) {
    const minutes = Math.floor(age / MINUTE);
    return { short: HISTORY_COPY.minutesAgo(minutes), long: HISTORY_COPY.minutesAgoLong(minutes), date: false };
  }
  if (age < DAY) {
    const hours = Math.floor(age / HOUR);
    return { short: HISTORY_COPY.hoursAgo(hours), long: HISTORY_COPY.hoursAgoLong(hours), date: false };
  }
  // Round: a daylight-saving day is 23 or 25 hours long.
  const days = Math.round((startOfDay(now.getTime()) - startOfDay(time)) / DAY);
  if (days <= 1) return { short: HISTORY_COPY.yesterday, long: HISTORY_COPY.yesterdayLong, date: false };
  if (days <= 6) return { short: HISTORY_COPY.daysAgo(days), long: HISTORY_COPY.daysAgoLong(days), date: false };
  const date = new Date(time);
  const year = date.getFullYear() === now.getFullYear() ? '' : ` ${date.getFullYear()}`;
  return {
    short: `${date.getDate()} ${HISTORY_COPY.months[date.getMonth()]}${year}`,
    long: `${date.getDate()} ${HISTORY_COPY.monthsLong[date.getMonth()]}${year}`,
    date: true,
  };
}

/** One merged Continue-watching entry → a row (5.2-B, C, D reuse 5.1's rules). */
export function historyItemFrom(item: ContinueWatchingItem): HistoryItem {
  const progress = progressFromItem(item);
  const status = myListStatus(item.series, progress);
  return {
    series: item.series,
    episode: item.lastWatched.number,
    watchedAt: timeOf(item.updatedAt) === null ? null : (item.updatedAt ?? null),
    finished: status.kind === 'finished',
    progress: myListProgressFraction(item.series, progress, status),
    target: myListTarget(item.series, progress, status),
  };
}

type BuildInput = {
  /** Home's merged Continue watching (`useHomeFeed`), already one per series. */
  progress: readonly ContinueWatchingItem[];
  hidden: HistoryHiddenMap;
};

/** 5.2-A: one row per series, newest first; unknown times last; removed series left out (5.2-E). */
export function buildHistory({ progress, hidden }: BuildInput): HistoryItem[] {
  const rows = progress.filter((item) => !hidden[item.series.id]).map(historyItemFrom);
  // Stable sort: equal (or unknown) times keep the merge's order.
  return rows.sort((a, b) => (timeOf(b.watchedAt) ?? -Infinity) - (timeOf(a.watchedAt) ?? -Infinity) || 0);
}

/** "EP 12 · 2 h ago" · "EP 60 · Finished" · "EP 3" (time unknown). */
export function metaLine(item: Pick<HistoryItem, 'episode' | 'watchedAt' | 'finished'>, now: Date): string {
  const episode = HISTORY_COPY.episode(item.episode);
  if (item.finished) return `${episode}${HISTORY_COPY.separator}${HISTORY_COPY.finished}`;
  const when = relativeTime(item.watchedAt, now);
  return when ? `${episode}${HISTORY_COPY.separator}${when.short}` : episode;
}

/**
 * One name per row: "Monsoon Hearts, episode 12, watched 2 hours ago. Resume." ·
 * "Ghar Wapsi, episode 45, finished. Open series."
 */
export function rowName(item: Pick<HistoryItem, 'series' | 'episode' | 'watchedAt' | 'finished'>, now: Date): string {
  const parts = [item.series.title, HISTORY_COPY.episodeLong(item.episode)];
  if (item.finished) {
    parts.push(HISTORY_COPY.finishedLong);
  } else {
    const when = relativeTime(item.watchedAt, now);
    if (when) parts.push(when.date ? HISTORY_COPY.watchedOn(when.long) : HISTORY_COPY.watched(when.long));
  }
  return `${parts.join(', ')}. ${item.finished ? HISTORY_COPY.openSeries : HISTORY_COPY.resume}`;
}

/** After removing a row, focus goes to the row below, else the one above, else null → empty state. */
export function focusAfterRemove(items: readonly Pick<HistoryItem, 'series'>[], removedId: string): string | null {
  const index = items.findIndex((item) => item.series.id === removedId);
  if (index < 0) return items[0]?.series.id ?? null;
  return items[index + 1]?.series.id ?? items[index - 1]?.series.id ?? null;
}

// ── Swipe (5.2-E) ───────────────────────────────────────────────────────────

/** A drag becomes a swipe once it is mostly sideways: left, or right to close an open row. */
export function shouldStartSwipe(dx: number, dy: number, isOpen: boolean): boolean {
  if (Math.abs(dx) <= HISTORY_LAYOUT.dragSlop || Math.abs(dx) <= Math.abs(dy) * 1.5) return false;
  return dx < 0 || isOpen;
}

/** The row's offset while dragging: never right of its place, never past its own width. */
export function clampSwipeOffset(offset: number, rowWidth: number): number {
  return Math.min(0, Math.max(-Math.max(rowWidth, 0), offset));
}

/**
 * Where a released swipe settles: past half the row → removed; past the 88 px action (or a fast
 * left flick) → open on Remove; otherwise closed.
 */
export function swipeOutcome(offset: number, velocityX: number, rowWidth: number): SwipeOutcome {
  const travel = -offset;
  if (rowWidth > 0 && travel >= rowWidth * HISTORY_LAYOUT.fullSwipeFraction) return 'remove';
  if (travel >= HISTORY_LAYOUT.actionWidth) return 'open';
  if (velocityX <= -HISTORY_LAYOUT.flickVelocity && travel > HISTORY_LAYOUT.dragSlop) return 'open';
  return 'close';
}

// ── Keys, segments ──────────────────────────────────────────────────────────

/** Web keys on a focused row: Delete / Backspace remove it; Escape closes an open swipe (5.2-F, I). */
export function historyKeyAction(key: string, swipeOpen: boolean): HistoryKeyAction {
  if (key === 'Delete' || key === 'Backspace') return 'remove';
  if (key === 'Escape' && swipeOpen) return 'closeSwipe';
  return null;
}

/** `/my-list?tab=history` (5.2-J) or `?tab=liked`. Anything else is Saved. */
export function tabFromParam(value: unknown): MyListTab {
  const first = Array.isArray(value) ? value[0] : value;
  return first === 'history' || first === 'liked' ? first : 'saved';
}
