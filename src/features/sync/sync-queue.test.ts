import {
  PROGRESS_SYNC_INTERVAL_MS,
  backoffMs,
  classifyError,
  dueEntries,
  entryKey,
  markDirty,
  nextWakeAt,
  type DirtyMap,
} from '@/features/sync/sync-queue';

const NOW = 1_000_000;

describe('markDirty / throttle (no per-play write storms)', () => {
  it('a first progress change is due now', () => {
    const dirty = markDirty({}, 'progress', 'a', { now: NOW, lastSentAt: undefined });
    expect(dirty[entryKey('progress', 'a')].notBefore).toBe(NOW);
  });

  it('progress right after a send waits for the interval; later ticks do not push it further out', () => {
    let dirty: DirtyMap = markDirty({}, 'progress', 'a', { now: NOW + 5_000, lastSentAt: NOW });
    const due = NOW + PROGRESS_SYNC_INTERVAL_MS;
    expect(dirty[entryKey('progress', 'a')].notBefore).toBe(due);
    dirty = markDirty(dirty, 'progress', 'a', { now: NOW + 10_000, lastSentAt: NOW });
    expect(dirty[entryKey('progress', 'a')].notBefore).toBe(due);
    expect(dueEntries(dirty, due - 1)).toHaveLength(0);
    expect(dueEntries(dirty, due)).toHaveLength(1);
  });

  it('an urgent change (pause, episode change, leaving) is due now and bumps the revision', () => {
    const first = markDirty({}, 'progress', 'a', { now: NOW + 5_000, lastSentAt: NOW });
    const urgent = markDirty(first, 'progress', 'a', { now: NOW + 6_000, lastSentAt: NOW, urgent: true });
    expect(urgent[entryKey('progress', 'a')].notBefore).toBe(NOW + 6_000);
    expect(urgent[entryKey('progress', 'a')].rev).toBe(first[entryKey('progress', 'a')].rev + 1);
  });

  it('saves and likes are never throttled', () => {
    const dirty = markDirty({}, 'save', 'a', { now: NOW, lastSentAt: NOW });
    expect(dirty[entryKey('save', 'a')].notBefore).toBe(NOW);
  });

  it('nextWakeAt is the earliest notBefore, or null when nothing is waiting', () => {
    expect(nextWakeAt({})).toBeNull();
    const dirty = markDirty(markDirty({}, 'like', 'a', { now: NOW + 9 }), 'save', 'b', { now: NOW + 3 });
    expect(nextWakeAt(dirty)).toBe(NOW + 3);
  });
});

describe('retry', () => {
  it('backs off exponentially and caps', () => {
    expect(backoffMs(0)).toBe(2_000);
    expect(backoffMs(1)).toBe(4_000);
    expect(backoffMs(3)).toBe(16_000);
    expect(backoffMs(20)).toBe(300_000);
  });

  it('only a refused write is permanent; offline, auth refresh and a missing table are retried', () => {
    expect(classifyError({ code: '23503' })).toBe('permanent'); // series no longer exists
    expect(classifyError({ code: '42501' })).toBe('permanent'); // RLS refused
    expect(classifyError({ code: '42P01' })).toBe('transient'); // migration not applied yet
    expect(classifyError({ code: 'PGRST205' })).toBe('transient');
    expect(classifyError(new TypeError('Failed to fetch'))).toBe('transient');
    expect(classifyError({ code: 'PGRST301' })).toBe('transient');
    expect(classifyError(undefined)).toBe('transient');
  });
});
