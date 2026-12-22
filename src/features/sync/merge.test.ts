import { mergeProgress, mergeSaves, mergeSets, type RemoteProgressRow, type RemoteSaveRow } from '@/features/sync/merge';
import type { WatchProgressRecord } from '@/types/progress';

const set = (...ids: string[]) => new Set(ids);

describe('mergeSets (likes; the id part of saves)', () => {
  it('is the union when nothing was synced before (first sign-in, guest → account)', () => {
    const { result, push } = mergeSets({ local: set('a', 'b'), remote: set('b', 'c'), dirty: set(), baseline: set() });
    expect([...result].sort()).toEqual(['a', 'b', 'c']);
    expect([...push]).toEqual(['a']); // local-only item goes up
  });

  it('drops a local-only item the server used to have (removed on another device)', () => {
    const { result, push } = mergeSets({ local: set('a', 'b'), remote: set('b'), dirty: set(), baseline: set('a', 'b') });
    expect([...result]).toEqual(['b']);
    expect(push.size).toBe(0);
  });

  it('a pending local removal wins over the server copy (offline unlike)', () => {
    const { result } = mergeSets({ local: set(), remote: set('a'), dirty: set('a'), baseline: set('a') });
    expect(result.has('a')).toBe(false);
  });

  it('a pending local add is kept and pushed even if it was in the baseline', () => {
    const { result, push } = mergeSets({ local: set('a'), remote: set(), dirty: set('a'), baseline: set('a') });
    expect(result.has('a')).toBe(true);
    expect(push.has('a')).toBe(true);
  });
});

describe('mergeSaves', () => {
  const remote = (id: string, saved: string, seen: number | null): RemoteSaveRow => ({ series_id: id, saved_at: saved, seen_released_count: seen });

  it('takes the server save time, the higher seen count, and queues a push when local is ahead', () => {
    const merged = mergeSaves({
      localMeta: { a: { savedAt: '2026-12-02T00:00:00.000Z', seenReleasedCount: 12 } },
      localIds: { a: true },
      remote: [remote('a', '2026-12-01T00:00:00.000Z', 10), remote('b', '2026-12-03T00:00:00.000Z', null)],
      dirty: set(),
      baseline: set(),
    });
    expect(merged.savedIds).toEqual({ a: true, b: true });
    expect(merged.savedMeta.a).toEqual({ savedAt: '2026-12-01T00:00:00.000Z', seenReleasedCount: 12 });
    expect(merged.savedMeta.b).toEqual({ savedAt: '2026-12-03T00:00:00.000Z' });
    expect([...merged.push]).toEqual(['a']);
  });

  it('pushes local-only saves with their original save time kept', () => {
    const merged = mergeSaves({
      localIds: { z: true },
      localMeta: { z: { savedAt: '2026-11-01T00:00:00.000Z' } },
      remote: [],
      dirty: set(),
      baseline: set(),
    });
    expect(merged.savedMeta.z.savedAt).toBe('2026-11-01T00:00:00.000Z');
    expect([...merged.push]).toEqual(['z']);
  });
});

describe('mergeProgress', () => {
  const rec = (episode: number, updatedAt: string, furthest = episode): WatchProgressRecord => ({
    episodeNumber: episode,
    positionSeconds: 10,
    durationSeconds: 60,
    updatedAt,
    furthestEpisodeNumber: furthest,
  });
  const row = (id: string, episode: number, updatedAt: string, extra: Partial<RemoteProgressRow> = {}): RemoteProgressRow => ({
    series_id: id,
    episode_number: episode,
    position_seconds: 10,
    duration_seconds: 60,
    furthest_episode_number: episode,
    hidden_at: null,
    updated_at: updatedAt,
    ...extra,
  });
  const T1 = '2026-12-01T10:00:00.000Z';
  const T2 = '2026-12-01T11:00:00.000Z';
  const T3 = '2026-12-01T12:00:00.000Z';

  it('keeps the newest updated_at per series and pushes the local one when it wins', () => {
    const merged = mergeProgress({
      localRecords: { a: rec(5, T3), b: rec(2, T1) },
      localHidden: {},
      remote: [row('a', 3, T2), row('b', 4, T2), row('c', 7, T1)],
      dirty: set(),
    });
    expect(merged.records.a.episodeNumber).toBe(5);
    expect(merged.records.b.episodeNumber).toBe(4);
    expect(merged.records.c.episodeNumber).toBe(7);
    expect([...merged.push]).toEqual(['a']);
  });

  it('never lowers the furthest episode when the server copy wins', () => {
    const merged = mergeProgress({
      localRecords: { a: rec(2, T1, 9) },
      localHidden: {},
      remote: [row('a', 3, T2)],
      dirty: set(),
    });
    expect(merged.records.a.episodeNumber).toBe(3);
    expect(merged.records.a.furthestEpisodeNumber).toBe(9);
    expect(merged.push.has('a')).toBe(true);
  });

  it('local-only progress is kept and pushed', () => {
    const merged = mergeProgress({ localRecords: { x: rec(1, T1) }, localHidden: {}, remote: [], dirty: set() });
    expect(merged.records.x).toBeDefined();
    expect(merged.push.has('x')).toBe(true);
  });

  it('a series is hidden only while its hide time is after its last progress', () => {
    const merged = mergeProgress({
      localRecords: {},
      localHidden: {},
      remote: [row('hid', 1, T1, { hidden_at: T2 }), row('back', 1, T3, { hidden_at: T2 })],
      dirty: set(),
    });
    expect(merged.hidden).toEqual({ hid: T2 });
  });

  it('a pending local un-hide beats the server’s hidden marker', () => {
    const merged = mergeProgress({
      localRecords: { a: rec(1, T1) },
      localHidden: {},
      remote: [row('a', 1, T1, { hidden_at: T2 })],
      dirty: set('a'),
    });
    expect(merged.hidden).toEqual({});
  });
});

it('keeps a local hide that has no progress record behind it', () => {
  const merged = mergeProgress({ localRecords: {}, localHidden: { sample: '2026-12-01T10:00:00.000Z' }, remote: [], dirty: new Set() });
  expect(merged.hidden).toEqual({ sample: '2026-12-01T10:00:00.000Z' });
});
