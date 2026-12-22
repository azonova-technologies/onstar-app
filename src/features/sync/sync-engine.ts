import { mergeProgress, mergeSaves, mergeSets, type RemoteProgressRow, type RemoteSaveRow } from '@/features/sync/merge';
import { backoffMs, classifyError, dueEntries, entryKey, markDirty, nextWakeAt, type DirtyEntry, type SyncKind } from '@/features/sync/sync-queue';
import { useSyncStore } from '@/features/sync/sync-state';
import type { SavedSeriesMeta } from '@/types/my-list';
import type { HistoryHiddenMap, WatchProgressMap } from '@/types/progress';

export type SaveRow = { series_id: string; saved_at: string; seen_released_count: number | null };
export type ProgressRow = RemoteProgressRow;

/** The server side (Supabase tables). Every method rejects with the PostgREST error on failure. */
export type RemotePort = {
  fetchSaves: (userId: string) => Promise<RemoteSaveRow[]>;
  fetchLikes: (userId: string) => Promise<string[]>;
  fetchProgress: (userId: string) => Promise<RemoteProgressRow[]>;
  upsertSave: (userId: string, row: SaveRow) => Promise<void>;
  deleteSave: (userId: string, seriesId: string) => Promise<void>;
  upsertLike: (userId: string, seriesId: string) => Promise<void>;
  deleteLike: (userId: string, seriesId: string) => Promise<void>;
  upsertProgress: (userId: string, row: ProgressRow) => Promise<void>;
};

/** The device side (the zustand stores). Writing through it must not call `notifySync`. */
export type LocalPort = {
  saves: () => { ids: Record<string, true>; meta: Record<string, SavedSeriesMeta> };
  setSaves: (ids: Record<string, true>, meta: Record<string, SavedSeriesMeta>) => void;
  likes: () => Record<string, true>;
  setLikes: (ids: Record<string, true>) => void;
  progress: () => { records: WatchProgressMap; hidden: HistoryHiddenMap };
  setProgress: (records: WatchProgressMap, hidden: HistoryHiddenMap) => void;
  /** Empties every person-owned store (and the sync bookkeeping), in memory and on disk. */
  resetAll: () => Promise<void>;
};

export type SyncUser = { id: string; isAnonymous: boolean };

export type SyncEngineDeps = {
  remote: RemotePort;
  local: LocalPort;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
  /** After a pull changed the device stores (the app refreshes queries that read progress). */
  onPulled?: () => void;
};

const time = (iso: string | undefined) => {
  const parsed = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * W3: keeps saves, likes and progress in step with Supabase while a session exists (guests too).
 * The device stores stay the instant, offline copy; the server wins on a pull; local changes are
 * remembered in a persisted dirty queue and sent in the background with backoff. Nothing here
 * throws into the UI.
 */
export function createSyncEngine(deps: SyncEngineDeps) {
  const { remote, local } = deps;
  const now = deps.now ?? Date.now;
  const setTimer = deps.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>));

  let user: SyncUser | null = null;
  let pulled = false;
  let epoch = 0;
  let timer: unknown = null;
  let pullAttempts = 0;
  let running: Promise<void> | null = null;
  let again = false;
  let forceNext = false;
  const lastSent = new Map<string, number>();

  const state = () => useSyncStore.getState();
  const setDirty = (update: (dirty: ReturnType<typeof state>['dirty']) => ReturnType<typeof state>['dirty']) =>
    useSyncStore.setState((current) => ({ dirty: update(current.dirty) }));

  function clearTimerIfAny() {
    if (timer !== null) clearTimer(timer);
    timer = null;
  }

  function schedule() {
    clearTimerIfAny();
    if (!user || !pulled) return;
    const wake = nextWakeAt(state().dirty);
    if (wake === null) return;
    const delay = Math.max(0, wake - now());
    if (delay === 0) {
      void flush();
      return;
    }
    timer = setTimer(() => {
      timer = null;
      void flush();
    }, delay);
  }

  function release(entry: DirtyEntry) {
    // Only clears what was sent: a newer change (higher rev) stays queued.
    setDirty((dirty) => {
      const current = dirty[entryKey(entry.kind, entry.seriesId)];
      if (!current || current.rev !== entry.rev) return dirty;
      const { [entryKey(entry.kind, entry.seriesId)]: _done, ...rest } = dirty;
      return rest;
    });
  }

  function setBaseline(kind: 'save' | 'like', seriesId: string, present: boolean) {
    useSyncStore.setState((current) => {
      const next = new Set(current.baseline[kind]);
      if (present) next.add(seriesId);
      else next.delete(seriesId);
      return { baseline: { ...current.baseline, [kind]: [...next] } };
    });
  }

  async function perform(entry: DirtyEntry, userId: string) {
    const id = entry.seriesId;
    if (entry.kind === 'save') {
      const { ids, meta } = local.saves();
      if (ids[id]) {
        await remote.upsertSave(userId, {
          series_id: id,
          saved_at: meta[id]?.savedAt ?? new Date(0).toISOString(),
          seen_released_count: meta[id]?.seenReleasedCount ?? null,
        });
      } else {
        await remote.deleteSave(userId, id);
      }
      setBaseline('save', id, Boolean(ids[id]));
    } else if (entry.kind === 'like') {
      const liked = Boolean(local.likes()[id]);
      if (liked) await remote.upsertLike(userId, id);
      else await remote.deleteLike(userId, id);
      setBaseline('like', id, liked);
    } else {
      const { records, hidden } = local.progress();
      const record = records[id];
      if (!record) return; // a hide with no record behind it has nothing to store
      const hiddenAt = hidden[id] && time(hidden[id]) > time(record.updatedAt) ? hidden[id] : null;
      lastSent.set(id, now());
      await remote.upsertProgress(userId, {
        series_id: id,
        episode_number: record.episodeNumber,
        position_seconds: Math.max(0, Math.round(record.positionSeconds)),
        duration_seconds: Math.max(0, Math.round(record.durationSeconds)),
        furthest_episode_number: Math.max(record.furthestEpisodeNumber, record.episodeNumber),
        hidden_at: hiddenAt,
        updated_at: record.updatedAt,
      });
    }
  }

  /** The server will never take this write: undo the optimistic change so the screen matches the server. */
  function rollback(entry: DirtyEntry) {
    const id = entry.seriesId;
    if (entry.kind === 'save') {
      const { ids, meta } = local.saves();
      if (!ids[id]) return;
      const { [id]: _removed, ...restIds } = ids;
      const { [id]: _meta, ...restMeta } = meta;
      local.setSaves(restIds, restMeta);
    } else if (entry.kind === 'like') {
      const likes = local.likes();
      if (!likes[id]) return;
      const { [id]: _removed, ...rest } = likes;
      local.setLikes(rest);
    }
    // Progress is kept on the device: a refused row only means this series is not stored remotely.
  }

  async function send(entry: DirtyEntry, myEpoch: number) {
    if (!user) return;
    try {
      await perform(entry, user.id);
      if (myEpoch === epoch) release(entry);
    } catch (error) {
      if (myEpoch !== epoch) return;
      if (classifyError(error) === 'permanent') {
        rollback(entry);
        release(entry);
        return;
      }
      setDirty((dirty) => {
        const current = dirty[entryKey(entry.kind, entry.seriesId)];
        if (!current) return dirty;
        const attempts = current.attempts + 1;
        // A newer change keeps its own (earlier) time; a failed one waits out the backoff.
        const notBefore = current.rev === entry.rev ? now() + backoffMs(current.attempts) : current.notBefore;
        return { ...dirty, [entryKey(entry.kind, entry.seriesId)]: { ...current, attempts, notBefore } };
      });
    }
  }

  async function run() {
    const myEpoch = epoch;
    do {
      again = false;
      const force = forceNext;
      forceNext = false;
      const entries = force ? Object.values(state().dirty) : dueEntries(state().dirty, now());
      for (const entry of entries) {
        if (myEpoch !== epoch) return;
        await send(entry, myEpoch);
      }
    } while (again && myEpoch === epoch);
  }

  function flush(options?: { force?: boolean }): Promise<void> {
    if (!user || !pulled) return Promise.resolve();
    if (options?.force) forceNext = true;
    if (running) {
      again = true;
      return running;
    }
    running = run()
      .catch(() => undefined)
      .finally(() => {
        running = null;
        schedule();
      });
    return running;
  }

  function schedulePullRetry(myEpoch: number, current: SyncUser) {
    const delay = backoffMs(pullAttempts);
    pullAttempts += 1;
    clearTimerIfAny();
    timer = setTimer(() => {
      timer = null;
      if (myEpoch === epoch) void start(current, true);
    }, delay);
  }

  async function start(next: SyncUser, isRetry = false): Promise<void> {
    if (!isRetry && user?.id === next.id) return;
    epoch += 1;
    const myEpoch = epoch;
    user = next;
    pulled = false;
    clearTimerIfAny();
    if (!isRetry) pullAttempts = 0;

    const current = state();
    if (current.ownerId !== null && current.ownerId !== next.id) {
      if (current.ownerIsAnonymous) {
        // Guest → account: the guest's device data is carried over; the guest's own queue and baseline are not.
        useSyncStore.setState({ dirty: {}, baseline: { save: [], like: [] } });
      } else {
        // Someone else's data (no log out in between): never hand it to this person.
        await local.resetAll();
        if (myEpoch !== epoch) return;
      }
    }

    let saves: RemoteSaveRow[];
    let likes: string[];
    let progress: RemoteProgressRow[];
    try {
      [saves, likes, progress] = await Promise.all([remote.fetchSaves(next.id), remote.fetchLikes(next.id), remote.fetchProgress(next.id)]);
    } catch {
      if (myEpoch === epoch) schedulePullRetry(myEpoch, next);
      return;
    }
    if (myEpoch !== epoch) return;

    // From here to the end of the merge there is no await: the device cannot change underneath it.
    const dirtyOf = (kind: SyncKind) =>
      new Set(Object.values(state().dirty).filter((entry) => entry.kind === kind).map((entry) => entry.seriesId));
    const baseline = state().baseline;

    const localSaves = local.saves();
    const mergedSaves = mergeSaves({
      localIds: localSaves.ids,
      localMeta: localSaves.meta,
      remote: saves,
      dirty: dirtyOf('save'),
      baseline: new Set(baseline.save),
    });
    local.setSaves(mergedSaves.savedIds, mergedSaves.savedMeta);

    const mergedLikes = mergeSets({ local: new Set(Object.keys(local.likes())), remote: new Set(likes), dirty: dirtyOf('like'), baseline: new Set(baseline.like) });
    local.setLikes(Object.fromEntries([...mergedLikes.result].map((id) => [id, true as const])));

    const localProgress = local.progress();
    const mergedProgress = mergeProgress({ localRecords: localProgress.records, localHidden: localProgress.hidden, remote: progress, dirty: dirtyOf('progress') });
    local.setProgress(mergedProgress.records, mergedProgress.hidden);

    const at = now();
    let dirty = state().dirty;
    for (const id of mergedSaves.push) dirty = markDirty(dirty, 'save', id, { now: at });
    for (const id of mergedLikes.push) dirty = markDirty(dirty, 'like', id, { now: at });
    for (const id of mergedProgress.push) dirty = markDirty(dirty, 'progress', id, { now: at });
    useSyncStore.setState({
      ownerId: next.id,
      ownerIsAnonymous: next.isAnonymous,
      dirty,
      baseline: { save: saves.map((row) => row.series_id), like: likes },
    });
    pulled = true;
    pullAttempts = 0;
    try {
      deps.onPulled?.();
    } catch {
      // A refresh hook must not stop the sync.
    }
    await flush();
  }

  return {
    /** A session exists: pull, merge, push what is only here, then keep sending changes. */
    start: (next: SyncUser) => start(next).catch(() => undefined),
    /** Session gone (log out) or sync switched off. The queue stays on disk until a log out clears it. */
    stop() {
      epoch += 1;
      user = null;
      pulled = false;
      running = null;
      clearTimerIfAny();
    },
    notify(kind: SyncKind, seriesId: string, options?: { urgent?: boolean }) {
      if (!user) return;
      setDirty((dirty) => markDirty(dirty, kind, seriesId, { now: now(), urgent: options?.urgent, lastSentAt: lastSent.get(seriesId) }));
      schedule();
    },
    flush: () => flush(),
    /** Send everything waiting now (before signing out), giving up after `timeoutMs`. */
    async flushAll(timeoutMs: number) {
      let giveUp: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>((resolve) => {
        giveUp = setTimeout(resolve, timeoutMs);
      });
      try {
        await Promise.race([flush({ force: true }), timeout]);
      } finally {
        clearTimeout(giveUp);
      }
    },
  };
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;
