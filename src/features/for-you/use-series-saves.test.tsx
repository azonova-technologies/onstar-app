import { act, renderHook } from '@testing-library/react-native';

import { useSavesStore, useSeriesSave } from '@/features/for-you/use-series-saves';

describe('useSeriesSave (3.1-N)', () => {
  beforeEach(() => {
    useSavesStore.setState({ savedIds: {} });
  });

  it('toggles a save for one series only', async () => {
    const a = await renderHook(() => useSeriesSave('a'));
    const b = await renderHook(() => useSeriesSave('b'));
    expect(a.result.current.isSaved).toBe(false);

    await act(async () => a.result.current.toggle());
    expect(a.result.current.isSaved).toBe(true);
    expect(b.result.current.isSaved).toBe(false);

    await act(async () => a.result.current.toggle());
    expect(a.result.current.isSaved).toBe(false);
  });

  it('every hook for the same series stays in sync (For You ↔ Series page)', async () => {
    const forYou = await renderHook(() => useSeriesSave('a'));
    const seriesPage = await renderHook(() => useSeriesSave('a'));
    await act(async () => forYou.result.current.toggle());
    expect(seriesPage.result.current.isSaved).toBe(true);
  });
});

describe('saves store — My List fields (5.1-A, D, H)', () => {
  beforeEach(() => {
    useSavesStore.setState({ savedIds: {}, savedMeta: {} });
  });

  it('a save records when, and how many episodes were out; unsaving drops both', () => {
    const now = new Date('2026-10-28T10:00:00.000Z');
    useSavesStore.getState().toggle('a', 12, now);
    expect(useSavesStore.getState().savedIds).toEqual({ a: true });
    expect(useSavesStore.getState().savedMeta).toEqual({ a: { savedAt: now.toISOString(), seenReleasedCount: 12 } });
    useSavesStore.getState().toggle('a');
    expect(useSavesStore.getState().savedIds).toEqual({});
    expect(useSavesStore.getState().savedMeta).toEqual({});
  });

  it('the hook passes the released count through (old callers without it still work)', async () => {
    const withCount = await renderHook(() => useSeriesSave('a', 30));
    await act(async () => withCount.result.current.toggle());
    expect(useSavesStore.getState().savedMeta.a?.seenReleasedCount).toBe(30);
    const without = await renderHook(() => useSeriesSave('b'));
    await act(async () => without.result.current.toggle());
    expect(useSavesStore.getState().savedMeta.b).toEqual({ savedAt: expect.any(String) });
  });

  it('removeMany returns what it removed; restore puts it back unchanged', () => {
    const store = useSavesStore.getState();
    store.toggle('a', 1, new Date('2026-10-01T00:00:00.000Z'));
    store.toggle('b', 2, new Date('2026-10-02T00:00:00.000Z'));
    const removed = useSavesStore.getState().removeMany(['a', 'missing']);
    expect(Object.keys(removed)).toEqual(['a']);
    expect(useSavesStore.getState().savedIds).toEqual({ b: true });
    useSavesStore.getState().restore(removed);
    expect(useSavesStore.getState().savedIds).toEqual({ b: true, a: true });
    expect(useSavesStore.getState().savedMeta.a).toEqual({ savedAt: '2026-10-01T00:00:00.000Z', seenReleasedCount: 1 });
  });

  it('markSeen updates a saved series only', () => {
    useSavesStore.getState().toggle('a', 10, new Date('2026-10-01T00:00:00.000Z'));
    useSavesStore.getState().markSeen('a', 12);
    useSavesStore.getState().markSeen('not-saved', 5);
    expect(useSavesStore.getState().savedMeta).toEqual({ a: { savedAt: '2026-10-01T00:00:00.000Z', seenReleasedCount: 12 } });
  });

  it('a stored list (even from before 5.1, without meta) replaces the first-run sample', () => {
    const { merge } = useSavesStore.persist.getOptions();
    const current = useSavesStore.getState();
    expect(merge?.({ savedIds: { x: true } }, current)).toMatchObject({ savedIds: { x: true }, savedMeta: {} });
    expect(merge?.({ savedIds: {}, savedMeta: {} }, current)).toMatchObject({ savedIds: {}, savedMeta: {} });
    // Nothing stored yet → keep what the store started with (the sample).
    expect(merge?.(undefined, current)).toBe(current);
  });
});
