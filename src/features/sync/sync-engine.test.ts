import { createSyncEngine, type LocalPort, type RemotePort } from '@/features/sync/sync-engine';
import { PROGRESS_SYNC_INTERVAL_MS, entryKey } from '@/features/sync/sync-queue';
import { useSyncStore } from '@/features/sync/sync-state';
import type { SavedSeriesMeta } from '@/types/my-list';
import type { HistoryHiddenMap, WatchProgressMap } from '@/types/progress';

type World = {
  saves: { ids: Record<string, true>; meta: Record<string, SavedSeriesMeta> };
  likes: Record<string, true>;
  progress: { records: WatchProgressMap; hidden: HistoryHiddenMap };
};

function setup(overrides: Partial<RemotePort> = {}) {
  let clock = 1_000_000;
  const timers: { at: number; fn: () => void; id: number }[] = [];
  let timerId = 0;
  const world: World = { saves: { ids: {}, meta: {} }, likes: {}, progress: { records: {}, hidden: {} } };
  const server = { saves: new Map<string, { saved_at: string; seen_released_count: number | null }>(), likes: new Set<string>(), progress: new Map<string, any>() };

  const local: LocalPort = {
    saves: () => world.saves,
    setSaves: (ids, meta) => void (world.saves = { ids: { ...ids }, meta: { ...meta } }),
    likes: () => world.likes,
    setLikes: (ids) => void (world.likes = { ...ids }),
    progress: () => world.progress,
    setProgress: (records, hidden) => void (world.progress = { records, hidden }),
    resetAll: jest.fn(async () => {
      world.saves = { ids: {}, meta: {} };
      world.likes = {};
      world.progress = { records: {}, hidden: {} };
      useSyncStore.setState({ ownerId: null, ownerIsAnonymous: false, dirty: {}, baseline: { save: [], like: [] } });
    }),
  };
  const remote: RemotePort = {
    fetchSaves: jest.fn(async () => [...server.saves].map(([series_id, row]) => ({ series_id, ...row }))),
    fetchLikes: jest.fn(async () => [...server.likes]),
    fetchProgress: jest.fn(async () => [...server.progress.values()]),
    upsertSave: jest.fn(async (_u, row) => void server.saves.set(row.series_id, { saved_at: row.saved_at, seen_released_count: row.seen_released_count })),
    deleteSave: jest.fn(async (_u, id) => void server.saves.delete(id)),
    upsertLike: jest.fn(async (_u, id) => void server.likes.add(id)),
    deleteLike: jest.fn(async (_u, id) => void server.likes.delete(id)),
    upsertProgress: jest.fn(async (_u, row) => void server.progress.set(row.series_id, row)),
    ...overrides,
  };
  const engine = createSyncEngine({
    remote,
    local,
    now: () => clock,
    setTimer: (fn, ms) => {
      timers.push({ at: clock + ms, fn, id: ++timerId });
      return timerId;
    },
    clearTimer: (id) => {
      const index = timers.findIndex((timer) => timer.id === id);
      if (index >= 0) timers.splice(index, 1);
    },
  });
  /** Moves time forward and runs every timer that came due. */
  const advance = async (ms: number) => {
    clock += ms;
    for (const timer of timers.filter((candidate) => candidate.at <= clock)) {
      timers.splice(timers.indexOf(timer), 1);
      timer.fn();
    }
    await settle();
  };
  return { engine, remote, local, world, server, advance, now: () => clock, timers };
}

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
const rec = (episode: number, updatedAt: string) => ({ episodeNumber: episode, positionSeconds: 10, durationSeconds: 60, updatedAt, furthestEpisodeNumber: episode });

beforeEach(() => {
  useSyncStore.setState({ ownerId: null, ownerIsAnonymous: false, dirty: {}, baseline: { save: [], like: [] } });
});

describe('pull then merge on sign-in', () => {
  it('unions saves and likes and pushes the local-only ones up', async () => {
    const t = setup();
    t.world.saves = { ids: { a: true }, meta: { a: { savedAt: '2026-12-01T00:00:00.000Z' } } };
    t.world.likes = { a: true };
    t.server.saves.set('b', { saved_at: '2026-12-02T00:00:00.000Z', seen_released_count: 4 });
    t.server.likes.add('c');

    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();

    expect(Object.keys(t.world.saves.ids).sort()).toEqual(['a', 'b']);
    expect(Object.keys(t.world.likes).sort()).toEqual(['a', 'c']);
    expect(t.remote.upsertSave).toHaveBeenCalledWith('u1', expect.objectContaining({ series_id: 'a', saved_at: '2026-12-01T00:00:00.000Z' }));
    expect(t.remote.upsertLike).toHaveBeenCalledWith('u1', 'a');
    expect(useSyncStore.getState().dirty).toEqual({});
    expect(useSyncStore.getState().ownerId).toBe('u1');
  });

  it('progress: newest updated_at per series wins on both sides', async () => {
    const t = setup();
    t.world.progress = { records: { a: rec(5, '2026-12-01T12:00:00.000Z'), b: rec(2, '2026-12-01T10:00:00.000Z') }, hidden: {} };
    t.server.progress.set('b', { series_id: 'b', episode_number: 4, position_seconds: 1, duration_seconds: 60, furthest_episode_number: 4, hidden_at: null, updated_at: '2026-12-01T11:00:00.000Z' });

    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();

    expect(t.world.progress.records.b.episodeNumber).toBe(4);
    expect(t.world.progress.records.a.episodeNumber).toBe(5);
    expect(t.remote.upsertProgress).toHaveBeenCalledTimes(1);
    expect(t.remote.upsertProgress).toHaveBeenCalledWith('u1', expect.objectContaining({ series_id: 'a', episode_number: 5 }));
  });

  it('a failed pull merges nothing, never rejects, and is retried later', async () => {
    const fetchSaves = jest.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue([]);
    const t = setup({ fetchSaves });
    t.world.likes = { a: true };

    await expect(t.engine.start({ id: 'u1', isAnonymous: false })).resolves.toBeUndefined();
    expect(useSyncStore.getState().ownerId).toBeNull();
    expect(t.remote.upsertLike).not.toHaveBeenCalled();

    await t.advance(5_000);
    expect(useSyncStore.getState().ownerId).toBe('u1');
    expect(t.remote.upsertLike).toHaveBeenCalledWith('u1', 'a');
  });

  it('an id the server used to have but no longer does was removed elsewhere: it is dropped, not resurrected', async () => {
    const t = setup();
    t.server.likes.add('a');
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    expect(t.world.likes).toEqual({ a: true });

    t.server.likes.delete('a'); // removed on another device
    t.engine.stop();
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    expect(t.world.likes).toEqual({});
  });
});

describe('guest → account, and a different person after logout', () => {
  it('a guest signing in to an existing account merges the guest’s local data into it', async () => {
    const t = setup();
    await t.engine.start({ id: 'guest', isAnonymous: true });
    await settle();
    t.world.saves = { ids: { g: true }, meta: { g: { savedAt: '2026-12-01T00:00:00.000Z' } } };
    t.world.likes = { g: true };
    t.server.saves.set('acct', { saved_at: '2026-11-01T00:00:00.000Z', seen_released_count: null });

    t.engine.stop();
    await t.engine.start({ id: 'registered', isAnonymous: false });
    await settle();

    expect(Object.keys(t.world.saves.ids).sort()).toEqual(['acct', 'g']);
    expect(t.local.resetAll).not.toHaveBeenCalled();
    expect(t.remote.upsertSave).toHaveBeenCalledWith('registered', expect.objectContaining({ series_id: 'g' }));
    expect(t.remote.upsertLike).toHaveBeenCalledWith('registered', 'g');
  });

  it('a different signed-in person (no logout in between) never inherits the previous person’s data', async () => {
    const t = setup();
    await t.engine.start({ id: 'alice', isAnonymous: false });
    await settle();
    t.world.likes = { a: true };
    t.engine.stop();

    await t.engine.start({ id: 'bob', isAnonymous: false });
    await settle();

    expect(t.local.resetAll).toHaveBeenCalledTimes(1);
    expect(t.world.likes).toEqual({});
    expect(t.remote.upsertLike).not.toHaveBeenCalledWith('bob', 'a');
  });

  it('logout clears the device, then the next sign-in pulls only that person’s data', async () => {
    const t = setup();
    t.server.likes.add('mine');
    await t.engine.start({ id: 'alice', isAnonymous: false });
    await settle();
    t.engine.stop();
    await t.local.resetAll(); // what logging out does (W5)
    t.server.likes.clear();
    t.server.likes.add('theirs');

    await t.engine.start({ id: 'bob', isAnonymous: false });
    await settle();
    expect(t.world.likes).toEqual({ theirs: true });
  });
});

describe('optimistic writes, retry and rollback', () => {
  it('a change is sent without blocking, and clears from the queue when the server accepts it', async () => {
    const t = setup();
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    t.world.likes = { a: true };

    t.engine.notify('like', 'a');
    expect(useSyncStore.getState().dirty[entryKey('like', 'a')]).toBeDefined();
    await settle();

    expect(t.remote.upsertLike).toHaveBeenCalledWith('u1', 'a');
    expect(useSyncStore.getState().dirty).toEqual({});
    expect(useSyncStore.getState().baseline.like).toEqual(['a']);
  });

  it('an unliked series is deleted on the server', async () => {
    const t = setup();
    t.server.likes.add('a');
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    t.world.likes = {};
    t.engine.notify('like', 'a');
    await settle();
    expect(t.remote.deleteLike).toHaveBeenCalledWith('u1', 'a');
  });

  it('offline: the change stays queued, backs off, and is retried until it lands', async () => {
    const upsertLike = jest.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(undefined);
    const t = setup({ upsertLike });
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    t.world.likes = { a: true };

    t.engine.notify('like', 'a');
    await settle();
    expect(upsertLike).toHaveBeenCalledTimes(1);
    expect(useSyncStore.getState().dirty[entryKey('like', 'a')].attempts).toBe(1);
    expect(t.world.likes).toEqual({ a: true }); // still liked on screen

    await t.advance(1_000);
    expect(upsertLike).toHaveBeenCalledTimes(1); // backoff not over
    await t.advance(1_000);
    expect(upsertLike).toHaveBeenCalledTimes(2);
    await t.advance(4_000);
    expect(upsertLike).toHaveBeenCalledTimes(3);
    expect(useSyncStore.getState().dirty).toEqual({});
  });

  it('a save the server refuses for good (series gone) is rolled back on the device', async () => {
    const upsertSave = jest.fn().mockRejectedValue({ code: '23503', message: 'fk' });
    const t = setup({ upsertSave });
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    t.world.saves = { ids: { gone: true, ok: true }, meta: { gone: { savedAt: 'x' }, ok: { savedAt: 'y' } } };

    t.engine.notify('save', 'gone');
    await settle();

    expect(t.world.saves.ids).toEqual({ ok: true });
    expect(t.world.saves.meta.gone).toBeUndefined();
    expect(useSyncStore.getState().dirty).toEqual({});
  });

  it('a change made while a send is in flight is not lost', async () => {
    let release: () => void = () => undefined;
    const upsertLike = jest.fn().mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve))).mockResolvedValue(undefined);
    const t = setup({ upsertLike });
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    t.world.likes = { a: true };
    t.engine.notify('like', 'a');
    await settle();
    t.world.likes = {};
    t.engine.notify('like', 'a'); // unliked while the first request is still out
    release();
    await settle();
    await settle();
    expect(t.remote.deleteLike).toHaveBeenCalledWith('u1', 'a');
    expect(useSyncStore.getState().dirty).toEqual({});
  });

  it('without a session nothing is queued or sent (device-only)', async () => {
    const t = setup();
    t.engine.notify('like', 'a');
    await settle();
    expect(useSyncStore.getState().dirty).toEqual({});
    expect(t.remote.upsertLike).not.toHaveBeenCalled();
  });
});

describe('progress throttle', () => {
  it('many ticks inside the window make one request; pause/episode change/leave send at once', async () => {
    const t = setup();
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    t.world.progress = { records: { a: rec(1, '2026-12-01T10:00:00.000Z') }, hidden: {} };

    t.engine.notify('progress', 'a');
    await settle();
    expect(t.remote.upsertProgress).toHaveBeenCalledTimes(1); // the first one goes out at once

    for (let i = 0; i < 3; i += 1) {
      await t.advance(5_000);
      t.world.progress = { records: { a: rec(1, '2026-12-01T10:00:0' + i + '.000Z') }, hidden: {} };
      t.engine.notify('progress', 'a');
    }
    await settle();
    expect(t.remote.upsertProgress).toHaveBeenCalledTimes(1); // 15 s in: the window has not passed yet

    await t.advance(PROGRESS_SYNC_INTERVAL_MS - 15_000);
    expect(t.remote.upsertProgress).toHaveBeenCalledTimes(2);

    t.engine.notify('progress', 'a', { urgent: true });
    await settle();
    expect(t.remote.upsertProgress).toHaveBeenCalledTimes(3);
  });

  it('flushAll (before logout) sends throttled progress immediately', async () => {
    const t = setup();
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    t.world.progress = { records: { a: rec(1, '2026-12-01T10:00:00.000Z') }, hidden: {} };
    t.engine.notify('progress', 'a');
    await settle();
    t.engine.notify('progress', 'a');
    await t.engine.flushAll(1000);
    expect(t.remote.upsertProgress).toHaveBeenCalledTimes(2);
  });

  it('sends hidden_at only while the hide is newer than the last progress', async () => {
    const t = setup();
    await t.engine.start({ id: 'u1', isAnonymous: false });
    await settle();
    t.world.progress = { records: { a: rec(1, '2026-12-01T10:00:00.000Z') }, hidden: { a: '2026-12-01T11:00:00.000Z' } };
    t.engine.notify('progress', 'a', { urgent: true });
    await settle();
    expect(t.remote.upsertProgress).toHaveBeenCalledWith('u1', expect.objectContaining({ hidden_at: '2026-12-01T11:00:00.000Z' }));
  });
});
