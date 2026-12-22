import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { HOME_FEED_QUERY_KEY } from '@/constants/home';
import { useWatchProgressSaver } from '@/features/progress/use-watch-progress-saver';
import { getWatchProgress, saveWatchProgress } from '@/features/progress/watch-progress';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { seriesQueryKey } from '@/features/series/series-detail';
import { createQueryClient } from '@/lib/query-client';

let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

const EPISODES = Array.from({ length: 20 }, (_, index) => ({ number: index + 1, isLocked: index + 1 > 12 }));
const records = () => useWatchProgressStore.getState().records;
const flush = () => act(async () => undefined);

let appStateListener: ((state: AppStateStatus) => void) | null = null;
let client = createQueryClient();

function renderSaver() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useWatchProgressSaver('bride', EPISODES), { wrapper });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-10-27T10:00:00.000Z'));
  mockFocused = true;
  useWatchProgressStore.setState({ records: {} });
  client = createQueryClient();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appStateListener = listener as (state: AppStateStatus) => void;
    return { remove: () => (appStateListener = null) } as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useWatchProgressSaver (3.2 §1.4)', () => {
  it('saves every 5 s while playing, skipping a save when the position hasn’t moved', async () => {
    const { result } = await renderSaver();
    await act(async () => {
      result.current.report(3, 2.5, 60);
      result.current.setPlaying(true);
    });
    await act(async () => jest.advanceTimersByTime(4999));
    expect(records().bride).toBeUndefined();

    await act(async () => jest.advanceTimersByTime(1));
    await flush();
    expect(records().bride).toMatchObject({ episodeNumber: 3, positionSeconds: 2.5, durationSeconds: 60 });
    const firstSave = records().bride.updatedAt;

    // Same position at the next tick (e.g. buffering): no write.
    jest.setSystemTime(new Date('2026-10-27T10:00:10.000Z'));
    await act(async () => jest.advanceTimersByTime(5000));
    await flush();
    expect(records().bride.updatedAt).toBe(firstSave);

    await act(async () => result.current.report(3, 7.5, 60));
    await act(async () => jest.advanceTimersByTime(5000));
    await flush();
    expect(records().bride.positionSeconds).toBe(7.5);
  });

  it('no timer while paused; pausing saves at once', async () => {
    const { result } = await renderSaver();
    await act(async () => {
      result.current.report(3, 10, 60);
      result.current.setPlaying(true);
    });
    await act(async () => result.current.setPlaying(false));
    await flush();
    expect(records().bride.positionSeconds).toBe(10);

    await act(async () => result.current.report(3, 20, 60));
    await act(async () => jest.advanceTimersByTime(20000));
    await flush();
    expect(records().bride.positionSeconds).toBe(10);
  });

  it('saves on blur, unmount, app background and seek', async () => {
    const view = await renderSaver();
    await act(async () => view.result.current.report(3, 11, 60));
    await act(async () => view.result.current.flush('seek'));
    await flush();
    expect(records().bride.positionSeconds).toBe(11);

    await act(async () => view.result.current.report(3, 12, 60));
    await act(async () => appStateListener?.('background'));
    await flush();
    expect(records().bride.positionSeconds).toBe(12);

    await act(async () => view.result.current.report(3, 13, 60));
    mockFocused = false;
    await view.rerender({});
    await flush();
    expect(records().bride.positionSeconds).toBe(13);

    mockFocused = true;
    await view.rerender({});
    await act(async () => view.result.current.report(3, 14, 60));
    await view.unmount();
    await flush();
    expect(records().bride.positionSeconds).toBe(14);
  });

  it('a new episode first saves the old one; a quick swipe-through never overwrites it', async () => {
    const { result } = await renderSaver();
    await act(async () => saveWatchProgress({ seriesId: 'bride', episodeNumber: 12, positionSeconds: 42, durationSeconds: 118 }));
    // EP 11 opened, swiped away after 1 s.
    await act(async () => result.current.report(11, 1, 60));
    await act(async () => result.current.report(12, 42.1, 118));
    await flush();
    expect(records().bride).toMatchObject({ episodeNumber: 12, positionSeconds: 42 });

    // EP 12 watched to 50 s, then a swipe to EP 11: EP 12 at 50 s is saved on the way out.
    await act(async () => result.current.report(12, 50, 118));
    await act(async () => result.current.report(11, 0, 60));
    await flush();
    expect(records().bride).toMatchObject({ episodeNumber: 12, positionSeconds: 50 });
  });

  it('end of an episode: progress moves to the next open one at 0, or stays at the end before a locked one', async () => {
    const { result } = await renderSaver();
    await act(async () => {
      result.current.report(3, 60, 60);
      result.current.flush('end');
    });
    await flush();
    expect(records().bride).toMatchObject({ episodeNumber: 4, positionSeconds: 0, furthestEpisodeNumber: 4 });

    await act(async () => {
      result.current.report(12, 118, 118);
      result.current.flush('end');
    });
    await flush();
    expect(records().bride).toMatchObject({ episodeNumber: 12, positionSeconds: 118 });
    await expect(getWatchProgress('bride')).resolves.toMatchObject({ furthestEpisodeNumber: 12 });
  });

  it('5 s saves only mark queries stale; an episode change refetches open screens', async () => {
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const { result } = await renderSaver();
    await act(async () => {
      result.current.report(3, 6, 60);
      result.current.flush('interval');
    });
    await flush();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: seriesQueryKey('bride'), refetchType: 'none' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: HOME_FEED_QUERY_KEY, refetchType: 'none' });

    invalidate.mockClear();
    await act(async () => result.current.report(3, 9, 60));
    await act(async () => result.current.report(4, 0, 60));
    await flush();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: seriesQueryKey('bride'), refetchType: 'active' });
  });

  it('a failed save is swallowed, skips invalidation and is retried on the next tick', async () => {
    const spy = jest.spyOn(useWatchProgressStore.getState(), 'save').mockImplementationOnce(() => {
      throw new Error('storage full');
    });
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const { result } = await renderSaver();
      await act(async () => result.current.report(3, 6, 60));
      await act(async () => result.current.flush('interval'));
      await flush();
      await flush();
      expect(spy).toHaveBeenCalledTimes(1);
      expect(unhandled).not.toHaveBeenCalled();
      expect(invalidate).not.toHaveBeenCalled();

      await act(async () => result.current.flush('interval'));
      await flush();
      expect(spy).toHaveBeenCalledTimes(2);
      expect(invalidate).toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});
