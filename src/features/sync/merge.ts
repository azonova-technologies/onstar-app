import type { SavedSeriesMeta } from '@/types/my-list';
import type { HistoryHiddenMap, WatchProgressMap, WatchProgressRecord } from '@/types/progress';

/**
 * Pure merge rules for the account sync (W3). The server is the source of truth, the device is the
 * instant/offline cache. After a pull:
 * - ids the person changed here and the server has not seen yet (`dirty`) keep their local state;
 * - ids on the server are on the device afterwards;
 * - ids only on the device are pushed up (union), unless the server used to have them (`baseline`,
 *   the ids known to be on the server at the last sync): then another device removed them.
 */
export type MergeSetsInput = {
  local: ReadonlySet<string>;
  remote: ReadonlySet<string>;
  dirty: ReadonlySet<string>;
  baseline: ReadonlySet<string>;
};

export function mergeSets({ local, remote, dirty, baseline }: MergeSetsInput): { result: Set<string>; push: Set<string> } {
  const result = new Set<string>();
  const push = new Set<string>();
  for (const id of new Set([...local, ...remote])) {
    const here = local.has(id);
    const there = remote.has(id);
    if (dirty.has(id)) {
      // An unsynced local change wins; the queue sends it (an add or a remove).
      if (here) {
        result.add(id);
        push.add(id);
      }
    } else if (there) {
      result.add(id);
    } else if (here && !baseline.has(id)) {
      result.add(id);
      push.add(id);
    }
    // here && baseline && !there: removed elsewhere, so drop it.
  }
  return { result, push };
}

export type RemoteSaveRow = { series_id: string; saved_at: string; seen_released_count: number | null };

export type MergedSaves = {
  savedIds: Record<string, true>;
  savedMeta: Record<string, SavedSeriesMeta>;
  push: Set<string>;
};

export function mergeSaves(input: {
  localIds: Readonly<Record<string, true>>;
  localMeta: Readonly<Record<string, SavedSeriesMeta>>;
  remote: readonly RemoteSaveRow[];
  dirty: ReadonlySet<string>;
  baseline: ReadonlySet<string>;
}): MergedSaves {
  const remoteById = new Map(input.remote.map((row) => [row.series_id, row]));
  const { result, push } = mergeSets({
    local: new Set(Object.keys(input.localIds)),
    remote: new Set(remoteById.keys()),
    dirty: input.dirty,
    baseline: input.baseline,
  });

  const savedIds: Record<string, true> = {};
  const savedMeta: Record<string, SavedSeriesMeta> = {};
  for (const id of result) {
    savedIds[id] = true;
    const local = input.localMeta[id];
    const row = remoteById.get(id);
    if (!row || input.dirty.has(id)) {
      savedMeta[id] = local ?? { savedAt: new Date(0).toISOString() };
      continue;
    }
    const seen = Math.max(row.seen_released_count ?? -1, local?.seenReleasedCount ?? -1);
    savedMeta[id] = { savedAt: row.saved_at, ...(seen >= 0 ? { seenReleasedCount: seen } : {}) };
    if (seen > (row.seen_released_count ?? -1)) push.add(id);
  }
  return { savedIds, savedMeta, push };
}

export type RemoteProgressRow = {
  series_id: string;
  episode_number: number;
  position_seconds: number;
  duration_seconds: number;
  furthest_episode_number: number;
  hidden_at: string | null;
  updated_at: string;
};

export type MergedProgress = { records: WatchProgressMap; hidden: HistoryHiddenMap; push: Set<string> };

const time = (iso: string | null | undefined) => {
  const parsed = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

export function recordFromRow(row: RemoteProgressRow): WatchProgressRecord {
  return {
    episodeNumber: row.episode_number,
    positionSeconds: row.position_seconds,
    durationSeconds: row.duration_seconds,
    updatedAt: row.updated_at,
    furthestEpisodeNumber: Math.max(row.furthest_episode_number, row.episode_number),
  };
}

export function mergeProgress(input: {
  localRecords: WatchProgressMap;
  localHidden: HistoryHiddenMap;
  remote: readonly RemoteProgressRow[];
  /** Series with an unsynced progress or hide change. */
  dirty: ReadonlySet<string>;
}): MergedProgress {
  const remoteById = new Map(input.remote.map((row) => [row.series_id, row]));
  const records: Record<string, WatchProgressRecord> = {};
  const hidden: Record<string, string> = {};
  const push = new Set<string>();

  for (const id of new Set([...Object.keys(input.localRecords), ...remoteById.keys()])) {
    const local = input.localRecords[id];
    const row = remoteById.get(id);
    let winner: WatchProgressRecord;
    if (local && (!row || input.dirty.has(id))) {
      winner = local;
      push.add(id);
    } else if (local && row) {
      const remote = recordFromRow(row);
      if (time(local.updatedAt) > time(remote.updatedAt)) {
        winner = local;
        push.add(id);
      } else {
        winner = { ...remote, furthestEpisodeNumber: Math.max(remote.furthestEpisodeNumber, local.furthestEpisodeNumber) };
        if (winner.furthestEpisodeNumber > row.furthest_episode_number) push.add(id);
      }
    } else if (row) {
      winner = recordFromRow(row);
    } else {
      continue;
    }
    records[id] = winner;

    // Hidden while the hide is newer than the last progress; a pending local change ignores the server's marker.
    const candidates = input.dirty.has(id) ? [input.localHidden[id]] : [input.localHidden[id], row?.hidden_at];
    const latest = candidates.filter((value): value is string => Boolean(value)).sort((a, b) => time(b) - time(a))[0];
    if (latest && time(latest) > time(winner.updatedAt)) hidden[id] = latest;
  }
  // A hide for a series with no progress record (a sample row) has nothing to sync; keep it here.
  for (const [id, at] of Object.entries(input.localHidden)) if (!(id in records)) hidden[id] = at;
  return { records, hidden, push };
}
