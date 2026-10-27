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
