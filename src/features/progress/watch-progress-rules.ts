import { PROGRESS_RULES } from '@/constants/progress';
import type { ContinueWatchingItem, Series } from '@/types/home';
import type { SaveWatchProgressInput, WatchProgressMap, WatchProgressRecord } from '@/types/progress';

/** The bits of an episode the rules need (a `SeriesEpisode` fits). */
type EpisodeLock = { number: number; isLocked: boolean };

const finite = (value: number) => (Number.isFinite(value) ? value : 0);

/** 3.2-E: watched to at least 95 %, or within the last 2 s. Unknown length → not finished. */
export function isEpisodeFinished(positionSeconds: number, durationSeconds: number): boolean {
  const duration = finite(durationSeconds);
  if (duration <= 0) return false;
  const position = finite(positionSeconds);
  return position >= duration * PROGRESS_RULES.finishedFraction || duration - position <= PROGRESS_RULES.finishedTailSeconds;
}

/**
 * What to store for one report (3.2-E). A finished episode moves the viewer to the next open
 * episode at 0; when the next one is locked (or this was the last), the finished one stays, at its end.
 */
export function progressToStore(input: SaveWatchProgressInput, episodes: readonly EpisodeLock[]): SaveWatchProgressInput {
  const position = Math.max(0, finite(input.positionSeconds));
  const duration = Math.max(0, finite(input.durationSeconds));
  if (!isEpisodeFinished(position, duration)) return { ...input, positionSeconds: position, durationSeconds: duration };
  const next = episodes.find((episode) => episode.number === input.episodeNumber + 1);
  if (next && !next.isLocked) {
    return { seriesId: input.seriesId, episodeNumber: next.number, positionSeconds: 0, durationSeconds: 0 };
  }
  return { ...input, positionSeconds: duration, durationSeconds: duration };
}

/** The last thing this player session wrote (or null before the first save). */
export type LastSave = { episodeNumber: number; positionSeconds: number } | null;

/**
 * Should a report be written? (3.2 §1.4)
 * - Not when nothing moved since the last save (same episode, < 0.5 s apart).
 * - Quick-swipe guard (3.2-E): an episode other than the saved one replaces it only after it has
 *   played 2 s, or once it's finished. A swipe through EP 13 never overwrites EP 12 at 0:42.
 */
export function shouldSaveProgress(
  report: Pick<SaveWatchProgressInput, 'episodeNumber' | 'positionSeconds' | 'durationSeconds'>,
  saved: Pick<WatchProgressRecord, 'episodeNumber'> | null,
  last: LastSave,
): boolean {
  const position = finite(report.positionSeconds);
  if (
    last &&
    last.episodeNumber === report.episodeNumber &&
    Math.abs(last.positionSeconds - position) < PROGRESS_RULES.minChangeSeconds
  ) {
    return false;
  }
  const isSavedEpisode = saved?.episodeNumber === report.episodeNumber;
  if (isSavedEpisode) return true;
  return position >= PROGRESS_RULES.quickStartSeconds || isEpisodeFinished(position, report.durationSeconds);
}

/**
 * Where to start a resumed episode, once its real length is known (3.2-E). Within the last 2 s,
 * past the end, or not a number → from the start. Length unknown → the saved second as is.
 */
export function resumePosition(savedSeconds: number, durationSeconds: number): number {
  const saved = finite(savedSeconds);
  if (saved <= 0) return 0;
  const duration = finite(durationSeconds);
  if (duration <= 0) return saved;
  return saved >= duration - PROGRESS_RULES.resumeTailSeconds ? 0 : saved;
}

const timeOf = (item: ContinueWatchingItem) => {
  const parsed = item.updatedAt ? Date.parse(item.updatedAt) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Continue watching = the sample list with this device's saved progress on top (3.2 §1.4): a saved
 * record replaces that series' sample entry, series watched for the first time are added, and the
 * list is newest first. Saved ids missing from the catalogue are skipped.
 */
export function mergeContinueWatching(
  sample: readonly ContinueWatchingItem[],
  saved: WatchProgressMap,
  catalogue: readonly Series[],
): ContinueWatchingItem[] {
  const byId = new Map<string, ContinueWatchingItem>(sample.map((item) => [item.series.id, item]));
  for (const [seriesId, record] of Object.entries(saved)) {
    const series = catalogue.find((candidate) => candidate.id === seriesId) ?? byId.get(seriesId)?.series;
    if (!series) continue;
    const previous = byId.get(seriesId);
    byId.set(seriesId, {
      series,
      lastWatched: { seriesId, number: record.episodeNumber },
      positionSeconds: record.positionSeconds,
      durationSeconds: record.durationSeconds,
      updatedAt: record.updatedAt,
      // The sample viewer's unlocks (3.1-C) still count after the first save.
      furthestEpisodeNumber: Math.max(
        record.furthestEpisodeNumber,
        previous?.furthestEpisodeNumber ?? previous?.lastWatched.number ?? 0,
      ),
    });
  }
  // Stable sort: equal times keep the sample order.
  return [...byId.values()].sort((a, b) => timeOf(b) - timeOf(a));
}

/** 0–1 bar under a Continue-watching poster: position / duration of the episode (3.2 §1.4). */
export function continueWatchingFraction(item: Pick<ContinueWatchingItem, 'positionSeconds' | 'durationSeconds'>): number {
  const duration = finite(item.durationSeconds ?? 0);
  if (duration <= 0) return 0;
  return Math.min(1, Math.max(0, finite(item.positionSeconds ?? 0) / duration));
}

/** The record a save produces, given what was stored before (the API's upsert does the same). */
export function nextRecord(input: SaveWatchProgressInput, previous: WatchProgressRecord | null, now: Date): WatchProgressRecord {
  return {
    episodeNumber: input.episodeNumber,
    positionSeconds: Math.max(0, finite(input.positionSeconds)),
    durationSeconds: Math.max(0, finite(input.durationSeconds)),
    updatedAt: now.toISOString(),
    furthestEpisodeNumber: Math.max(input.episodeNumber, previous?.furthestEpisodeNumber ?? 0),
  };
}
