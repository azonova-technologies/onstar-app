import { act, renderHook } from '@testing-library/react-native';

import { MOCK_FOR_YOU_SERIES } from '@/data/mock-for-you';
import { useLikesStore, useSeriesLike } from '@/features/for-you/use-series-likes';

const series = MOCK_FOR_YOU_SERIES[0];

describe('useSeriesLike', () => {
  beforeEach(() => {
    useLikesStore.setState({ likedIds: {} });
  });

  it('starts unliked with everyone’s count', async () => {
    const { result } = await renderHook(() => useSeriesLike(series));
    expect(result.current.isLiked).toBe(false);
    expect(result.current.count).toBe(series.likeCount);
  });

  it('toggles a like and adds this viewer to the count', async () => {
    const { result } = await renderHook(() => useSeriesLike(series));
    await act(async () => result.current.toggle());
    expect(result.current).toMatchObject({ isLiked: true, count: series.likeCount + 1 });
    await act(async () => result.current.toggle());
    expect(result.current).toMatchObject({ isLiked: false, count: series.likeCount });
  });

  it('like() never unlikes (double tap)', async () => {
    const { result } = await renderHook(() => useSeriesLike(series));
    await act(async () => result.current.like());
    await act(async () => result.current.like());
    expect(result.current).toMatchObject({ isLiked: true, count: series.likeCount + 1 });
  });

  it('keeps likes per series', async () => {
    const other = MOCK_FOR_YOU_SERIES[1];
    useLikesStore.getState().like(other.id);
    const { result } = await renderHook(() => useSeriesLike(series));
    expect(result.current.isLiked).toBe(false);
    expect(useLikesStore.getState().likedIds).toEqual({ [other.id]: true });
  });
});
