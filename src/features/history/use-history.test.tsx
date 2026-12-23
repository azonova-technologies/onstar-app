import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { BackHandler } from 'react-native';

import { COLLECTION_QUERY_KEY } from '@/constants/genre';
import { HISTORY_COPY, HISTORY_TIMING } from '@/constants/history';
import { HOME_FEED_QUERY_KEY } from '@/constants/home';
import { ROUTES } from '@/constants/routes';
import { useHistory } from '@/features/history/use-history';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { setSyncHandler } from '@/features/sync/sync-notify';
import { makeSeries } from '@/test-utils/series';
import type { ContinueWatchingItem, HomeFeed } from '@/types/home';

const mockRouter = { push: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => effect(), [effect]),
  };
});

const mockFeed = { data: undefined as Pick<HomeFeed, 'continueWatching'> | undefined, isPending: false, isError: false, refetch: jest.fn() };
jest.mock('@/features/home/use-home-feed', () => ({ useHomeFeed: () => mockFeed }));

const item = (id: string, updatedAt: string | undefined, episode = 3): ContinueWatchingItem => ({
  series: makeSeries({ id, title: `Series ${id}` }),
  lastWatched: { seriesId: id, number: episode },
  positionSeconds: 10,
  durationSeconds: 60,
  updatedAt,
});

const OLD = item('old', '2026-10-01T10:00:00.000Z');
const MID = item('mid', '2026-10-05T10:00:00.000Z');
const NEW = item('new', '2026-10-09T10:00:00.000Z');

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
const notify = jest.fn();

const setup = async (active = true) => renderHook(() => useHistory(active), { wrapper });
const ids = (result: { current: ReturnType<typeof useHistory> }) => result.current.items.map((row) => row.series.id);

describe('useHistory', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    client = new QueryClient();
    mockFeed.data = { continueWatching: [OLD, NEW, MID] };
    mockFeed.isPending = false;
    mockFeed.isError = false;
    useWatchProgressStore.setState({ records: {}, hidden: {} });
    setSyncHandler({ notify, flushAll: jest.fn(async () => undefined) });
  });

  afterEach(() => {
    setSyncHandler(null);
    client.clear();
    jest.useRealTimers();
  });

  describe('items', () => {
    it('orders newest first, with unknown times last, and drops hidden series', async () => {
      mockFeed.data = { continueWatching: [item('none', undefined), OLD, NEW, MID] };
      const { result } = await setup();
      expect(ids(result)).toEqual(['new', 'mid', 'old', 'none']);
      expect(result.current.items[3]?.watchedAt).toBeNull();

      await act(async () => useWatchProgressStore.getState().hide(['mid']));
      expect(ids(result)).toEqual(['new', 'old', 'none']);
    });

    it('is empty while the feed has no data, and passes loading / error through', async () => {
      mockFeed.data = undefined;
      mockFeed.isPending = true;
      const { result } = await setup();
      expect(result.current.items).toEqual([]);
      expect(result.current.isPending).toBe(true);
      expect(result.current.isError).toBe(false);
      expect(result.current.refetch).toBe(mockFeed.refetch);
    });
  });

  describe('remove', () => {
    it('hides the series, offers Undo, announces, refreshes Home and the See all pages, and syncs urgently', async () => {
      const invalidate = jest.spyOn(client, 'invalidateQueries');
      const { result } = await setup();
      await act(async () => result.current.remove('mid'));

      expect(ids(result)).toEqual(['new', 'old']);
      expect(useWatchProgressStore.getState().hidden.mid).toEqual(expect.any(String));
      expect(result.current.undo).toMatchObject({ message: HISTORY_COPY.removed, label: HISTORY_COPY.undoRemoveLabel });
      expect(result.current.toast.message).toBe(HISTORY_COPY.removed);
      expect(result.current.toast.silent).toBe(true);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: HOME_FEED_QUERY_KEY });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: [COLLECTION_QUERY_KEY] });
      expect(notify).toHaveBeenCalledTimes(1);
      expect(notify).toHaveBeenCalledWith('progress', 'mid', { urgent: true });
    });

    it('keeps the watch progress record: only the hidden marker is added', async () => {
      useWatchProgressStore.setState({
        records: { mid: { episodeNumber: 3, positionSeconds: 10, durationSeconds: 60, updatedAt: MID.updatedAt!, furthestEpisodeNumber: 3 } },
        hidden: {},
      });
      const { result } = await setup();
      await act(async () => result.current.remove('mid'));
      expect(useWatchProgressStore.getState().records.mid?.furthestEpisodeNumber).toBe(3);
    });

    it('ignores a series that is not in the list: nothing hidden, no Undo, no sync', async () => {
      const { result } = await setup();
      await act(async () => result.current.remove('ghost'));
      expect(useWatchProgressStore.getState().hidden).toEqual({});
      expect(result.current.undo).toBeNull();
      expect(notify).not.toHaveBeenCalled();
    });

    it('closes an open swipe row', async () => {
      const { result } = await setup();
      await act(async () => result.current.setRowOpen('mid', true));
      expect(result.current.openId).toBe('mid');
      await act(async () => result.current.remove('mid'));
      expect(result.current.openId).toBeNull();
    });

    it('Undo disappears after the undo window', async () => {
      const { result } = await setup();
      await act(async () => result.current.remove('mid'));
      await act(async () => {
        jest.advanceTimersByTime(HISTORY_TIMING.undoMs - 1);
      });
      expect(result.current.undo).not.toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(result.current.undo).toBeNull();
      // The removal stands.
      expect(ids(result)).toEqual(['new', 'old']);
    });

    it('a second remove replaces the Undo (new id) and restarts the timer', async () => {
      const { result } = await setup();
      await act(async () => result.current.remove('mid'));
      const first = result.current.undo?.id;
      await act(async () => {
        jest.advanceTimersByTime(HISTORY_TIMING.undoMs - 100);
      });
      await act(async () => result.current.remove('old'));
      expect(result.current.undo?.id).toBe((first ?? 0) + 1);
      await act(async () => {
        jest.advanceTimersByTime(HISTORY_TIMING.undoMs - 100);
      });
      expect(result.current.undo).not.toBeNull();
      // Undo only restores the last removal.
      await act(async () => result.current.undo?.run());
      expect(ids(result)).toEqual(['new', 'old']);
    });
  });

  describe('Undo', () => {
    it('puts a removed series back in its place and syncs the un-hide', async () => {
      const { result } = await setup();
      await act(async () => result.current.remove('mid'));
      notify.mockClear();
      await act(async () => result.current.undo?.run());

      expect(ids(result)).toEqual(['new', 'mid', 'old']);
      expect(useWatchProgressStore.getState().hidden).toEqual({});
      expect(result.current.undo).toBeNull();
      expect(result.current.toast.message).toBe(HISTORY_COPY.restored);
      expect(notify).toHaveBeenCalledWith('progress', 'mid', { urgent: true });
    });

    it('stays while held, and starts its window again when released', async () => {
      const { result } = await setup();
      await act(async () => result.current.remove('mid'));
      await act(async () => result.current.undo?.hold(true));
      await act(async () => {
        jest.advanceTimersByTime(HISTORY_TIMING.undoMs * 3);
      });
      expect(result.current.undo).not.toBeNull();
      await act(async () => result.current.undo?.hold(false));
      await act(async () => {
        jest.advanceTimersByTime(HISTORY_TIMING.undoMs);
      });
      expect(result.current.undo).toBeNull();
    });

    it('is exposed only while there is something to undo', async () => {
      const { result } = await setup();
      expect(result.current.undo).toBeNull();
    });
  });

  describe('clear', () => {
    it('hides every row at once, with one sync per series, and Undo restores them all', async () => {
      const { result } = await setup();
      await act(async () => result.current.clear());

      expect(result.current.items).toEqual([]);
      expect(Object.keys(useWatchProgressStore.getState().hidden).sort()).toEqual(['mid', 'new', 'old']);
      expect(result.current.undo).toMatchObject({ message: HISTORY_COPY.cleared, label: HISTORY_COPY.undoClearLabel });
      expect(result.current.toast.message).toBe(HISTORY_COPY.cleared);
      expect(notify.mock.calls.map((call) => call[1]).sort()).toEqual(['mid', 'new', 'old']);
      expect(notify.mock.calls.every((call) => call[0] === 'progress' && call[2]?.urgent === true)).toBe(true);

      await act(async () => result.current.undo?.run());
      expect(ids(result)).toEqual(['new', 'mid', 'old']);
    });

    it('does nothing on an empty history', async () => {
      mockFeed.data = { continueWatching: [] };
      const { result } = await setup();
      await act(async () => result.current.clear());
      expect(result.current.undo).toBeNull();
      expect(notify).not.toHaveBeenCalled();
    });

    it('only hides what is shown: an earlier removal keeps its original marker', async () => {
      useWatchProgressStore.getState().hide(['old'], new Date('2026-01-01T00:00:00.000Z'));
      const { result } = await setup();
      await act(async () => result.current.clear());
      // `old` is cleared again by Clear only if it was listed; it was not, so Undo must not un-hide it.
      await act(async () => result.current.undo?.run());
      expect(Object.keys(useWatchProgressStore.getState().hidden)).toEqual(['old']);
    });
  });

  describe('swipe rows', () => {
    it('opening one row closes the other (one open at a time)', async () => {
      const { result } = await setup();
      await act(async () => result.current.setRowOpen('mid', true));
      await act(async () => result.current.setRowOpen('old', true));
      expect(result.current.openId).toBe('old');
    });

    it('closing a row that is not the open one leaves the open one alone', async () => {
      const { result } = await setup();
      await act(async () => result.current.setRowOpen('mid', true));
      await act(async () => result.current.setRowOpen('old', false));
      expect(result.current.openId).toBe('mid');
      await act(async () => result.current.setRowOpen('mid', false));
      expect(result.current.openId).toBeNull();
    });

    it('a drag starting on another row closes the open one; on the open row it stays', async () => {
      const { result } = await setup();
      await act(async () => result.current.setRowOpen('mid', true));
      await act(async () => result.current.swipeStarted('mid'));
      expect(result.current.openId).toBe('mid');
      await act(async () => result.current.swipeStarted('old'));
      expect(result.current.openId).toBeNull();
    });

    it('closeSwipe closes the open row', async () => {
      const { result } = await setup();
      await act(async () => result.current.setRowOpen('mid', true));
      await act(async () => result.current.closeSwipe());
      expect(result.current.openId).toBeNull();
    });

    it('Android Back closes an open row and is not claimed otherwise', async () => {
      const handlers: (() => boolean | null | undefined)[] = [];
      const remove = jest.fn();
      const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
        handlers.push(handler as () => boolean | null | undefined);
        return { remove };
      });
      const { result } = await setup();
      expect(handlers).toHaveLength(0);

      await act(async () => result.current.setRowOpen('mid', true));
      expect(handlers).toHaveLength(1);
      let handled: boolean | null | undefined = false;
      await act(async () => {
        handled = handlers[0]();
      });
      expect(handled).toBe(true);
      expect(result.current.openId).toBeNull();
      expect(remove).toHaveBeenCalled();
      spy.mockRestore();
    });

    it('does not listen for Back while the segment is not shown', async () => {
      const spy = jest.spyOn(BackHandler, 'addEventListener');
      const { result } = await setup(false);
      await act(async () => result.current.setRowOpen('mid', true));
      expect(spy).not.toHaveBeenCalledWith('hardwareBackPress', expect.any(Function));
      spy.mockRestore();
    });
  });

  describe('reset and leaving', () => {
    it('reset closes the open row and drops Undo; the removal stands', async () => {
      const { result } = await setup();
      await act(async () => result.current.setRowOpen('old', true));
      await act(async () => result.current.remove('mid'));
      await act(async () => result.current.setRowOpen('old', true));
      await act(async () => result.current.reset());
      expect(result.current.openId).toBeNull();
      expect(result.current.undo).toBeNull();
      expect(ids(result)).toEqual(['new', 'old']);
    });

    it('switching the segment off drops Undo', async () => {
      const { result, rerender } = await renderHook(({ active }: { active: boolean }) => useHistory(active), {
        wrapper,
        initialProps: { active: true },
      });
      await act(async () => result.current.remove('mid'));
      expect(result.current.undo).not.toBeNull();
      await rerender({ active: false });
      expect(result.current.undo).toBeNull();
    });
  });

  describe('clock', () => {
    it('refreshes `now` every minute while shown, and not while hidden', async () => {
      jest.setSystemTime(new Date('2026-10-10T10:00:00.000Z'));
      const shown = await setup(true);
      const hiddenHook = await setup(false);
      const before = shown.result.current.now.getTime();
      const hiddenBefore = hiddenHook.result.current.now.getTime();
      await act(async () => {
        jest.advanceTimersByTime(HISTORY_TIMING.clockTickMs);
      });
      expect(shown.result.current.now.getTime()).toBe(before + HISTORY_TIMING.clockTickMs);
      expect(hiddenHook.result.current.now.getTime()).toBe(hiddenBefore);
    });
  });

  describe('navigation', () => {
    it('open pushes the row target and closes the swipe', async () => {
      const { result } = await setup();
      await act(async () => result.current.setRowOpen('mid', true));
      const row = result.current.items.find((entry) => entry.series.id === 'mid');
      await act(async () => result.current.open(row!));
      expect(mockRouter.push).toHaveBeenCalledWith(row!.target.href);
      expect(result.current.openId).toBeNull();
    });

    it('goHome navigates to Home', async () => {
      const { result } = await setup();
      result.current.goHome();
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    });
  });
});
