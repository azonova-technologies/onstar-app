import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { BackHandler } from 'react-native';

import { MY_LIST_COPY, MY_LIST_TIMING } from '@/constants/my-list';
import { playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useMyList } from '@/features/my-list/use-my-list';
import { setSyncHandler } from '@/features/sync/sync-notify';
import { makeSeries } from '@/test-utils/series';
import type { ContinueWatchingItem } from '@/types/home';

const mockRouter = { push: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => effect(), [effect]),
  };
});

const mockFeed = {
  data: undefined as { catalogue: ReturnType<typeof makeSeries>[]; continueWatching: ContinueWatchingItem[] } | undefined,
  isPending: false,
  isError: false,
  refetch: jest.fn(),
};
jest.mock('@/features/home/use-home-feed', () => ({ useHomeFeed: () => mockFeed }));

const A = makeSeries({ id: 'a', title: 'Alpha' });
const B = makeSeries({ id: 'b', title: 'Beta' });
const C = makeSeries({ id: 'c', title: 'Gamma' });
/** Ongoing: 20 of 60 out. */
const D = makeSeries({ id: 'd', title: 'Delta', status: 'ongoing', episodeCount: 60, releasedEpisodeCount: 20 });

const watchedToEnd = (series: ReturnType<typeof makeSeries>, episode: number): ContinueWatchingItem => ({
  series,
  lastWatched: { seriesId: series.id, number: episode },
  positionSeconds: 60,
  durationSeconds: 60,
  furthestEpisodeNumber: episode,
  updatedAt: '2026-10-09T10:00:00.000Z',
});

const notify = jest.fn();
let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
const setup = () => renderHook(() => useMyList(), { wrapper });
type Hook = Awaited<ReturnType<typeof setup>>['result'];
const ids = (result: Hook) => result.current.items.map((item) => item.series.id);

const SAVED_AT = { a: '2026-10-01T00:00:00.000Z', b: '2026-10-03T00:00:00.000Z', c: '2026-10-02T00:00:00.000Z', d: '2026-10-04T00:00:00.000Z' };

describe('useMyList', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    client = new QueryClient();
    mockFeed.data = { catalogue: [A, B, C, D], continueWatching: [] };
    mockFeed.isPending = false;
    mockFeed.isError = false;
    useSavesStore.setState({
      savedIds: { a: true, b: true, c: true },
      savedMeta: { a: { savedAt: SAVED_AT.a }, b: { savedAt: SAVED_AT.b }, c: { savedAt: SAVED_AT.c } },
    });
    setSyncHandler({ notify, flushAll: jest.fn(async () => undefined) });
  });

  afterEach(() => {
    setSyncHandler(null);
    client.clear();
    jest.useRealTimers();
  });

  describe('items', () => {
    it('lists saved series newest saved first and skips ids missing from the catalogue', async () => {
      useSavesStore.setState({
        savedIds: { a: true, b: true, c: true, ghost: true },
        savedMeta: { a: { savedAt: SAVED_AT.a }, b: { savedAt: SAVED_AT.b }, c: { savedAt: SAVED_AT.c }, ghost: { savedAt: '2026-12-01T00:00:00.000Z' } },
      });
      const { result } = await setup();
      expect(ids(result)).toEqual(['b', 'c', 'a']);
    });

    it('a series saved later shows on top at once (live from the store)', async () => {
      const { result } = await setup();
      await act(async () => useSavesStore.getState().toggle('d', 20, new Date('2026-10-05T00:00:00.000Z')));
      expect(ids(result)).toEqual(['d', 'b', 'c', 'a']);
    });

    it('is empty until the feed has data; loading and error pass through', async () => {
      mockFeed.data = undefined;
      mockFeed.isPending = true;
      const { result } = await setup();
      expect(result.current.items).toEqual([]);
      expect(result.current.isPending).toBe(true);
      expect(result.current.isError).toBe(false);
    });

    it('statuses: not started, in progress at the resume episode, finished', async () => {
      mockFeed.data = {
        catalogue: [A, B, C, D],
        continueWatching: [
          { series: B, lastWatched: { seriesId: 'b', number: 7 }, positionSeconds: 5, durationSeconds: 60, furthestEpisodeNumber: 7 },
          watchedToEnd(C, 60),
        ],
      };
      const { result } = await setup();
      const status = Object.fromEntries(result.current.items.map((item) => [item.series.id, item.status]));
      expect(status.a).toEqual({ kind: 'notStarted' });
      expect(status.b).toEqual({ kind: 'inProgress', episode: 7, total: 60 });
      expect(status.c).toEqual({ kind: 'finished' });
    });

    it('"New EPs": shown only once more episodes are out than the viewer had seen, and clears when opened', async () => {
      useSavesStore.setState({
        savedIds: { d: true },
        savedMeta: { d: { savedAt: SAVED_AT.d, seenReleasedCount: 12 } },
      });
      mockFeed.data = { catalogue: [D], continueWatching: [watchedToEnd(D, 12)] };
      const { result } = await setup();
      expect(result.current.items[0]?.status).toEqual({ kind: 'newEpisodes', firstNew: 13 });
      expect(result.current.items[0]?.target.href).toEqual(playerHref('d', 13));

      await act(async () => result.current.open(result.current.items[0]!));
      // The viewer has now seen all 20 released episodes: no longer new.
      expect(useSavesStore.getState().savedMeta.d?.seenReleasedCount).toBe(20);
      expect(result.current.items[0]?.status.kind).toBe('inProgress');
    });

    it('no "New EPs" when nothing new is out', async () => {
      useSavesStore.setState({ savedIds: { d: true }, savedMeta: { d: { savedAt: SAVED_AT.d, seenReleasedCount: 20 } } });
      mockFeed.data = { catalogue: [D], continueWatching: [watchedToEnd(D, 20)] };
      const caughtUp = await setup();
      expect(caughtUp.result.current.items[0]?.status.kind).toBe('inProgress');
    });

    it('no "New EPs" while the viewer is part-way through the last episode they knew', async () => {
      useSavesStore.setState({ savedIds: { d: true }, savedMeta: { d: { savedAt: SAVED_AT.d, seenReleasedCount: 12 } } });
      mockFeed.data = {
        catalogue: [D],
        continueWatching: [{ series: D, lastWatched: { seriesId: 'd', number: 12 }, positionSeconds: 5, durationSeconds: 60, furthestEpisodeNumber: 12 }],
      };
      const midEpisode = await setup();
      expect(midEpisode.result.current.items[0]?.status.kind).toBe('inProgress');
    });
  });

  describe('open', () => {
    it('pushes the target: EP 1 for not started, the Series page for finished', async () => {
      mockFeed.data = { catalogue: [A, B, C, D], continueWatching: [watchedToEnd(C, 60)] };
      const { result } = await setup();
      const byId = (id: string) => result.current.items.find((item) => item.series.id === id)!;
      await act(async () => result.current.open(byId('a')));
      expect(mockRouter.push).toHaveBeenLastCalledWith(playerHref('a', 1));
      await act(async () => result.current.open(byId('c')));
      expect(mockRouter.push).toHaveBeenLastCalledWith(seriesHref('c'));
    });

    it('opening anything but a New EPs series leaves the seen count alone and syncs nothing', async () => {
      const { result } = await setup();
      await act(async () => result.current.open(result.current.items[0]!));
      expect(useSavesStore.getState().savedMeta.b).toEqual({ savedAt: SAVED_AT.b });
      expect(notify).not.toHaveBeenCalled();
    });

    it('opening a New EPs series syncs the updated save once', async () => {
      useSavesStore.setState({ savedIds: { d: true }, savedMeta: { d: { savedAt: SAVED_AT.d, seenReleasedCount: 12 } } });
      mockFeed.data = { catalogue: [D], continueWatching: [watchedToEnd(D, 12)] };
      const { result } = await setup();
      await act(async () => result.current.open(result.current.items[0]!));
      expect(notify).toHaveBeenCalledTimes(1);
      expect(notify).toHaveBeenCalledWith('save', 'd', undefined);
    });

    it('goHome navigates to Home', async () => {
      const { result } = await setup();
      result.current.goHome();
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    });
  });

  describe('Edit mode and selection', () => {
    it('starts empty-handed; select, select all, deselect', async () => {
      const { result } = await setup();
      expect(result.current.editing).toBe(false);
      await act(async () => result.current.startEditing());
      expect(result.current.editing).toBe(true);
      expect(result.current.selection).toEqual([]);

      await act(async () => result.current.toggleItem('c'));
      expect(result.current.selection).toEqual(['c']);
      expect(result.current.allSelected).toBe(false);
      await act(async () => result.current.toggleItem('c'));
      expect(result.current.selection).toEqual([]);

      await act(async () => result.current.toggleAll());
      expect(result.current.selection).toEqual(['b', 'c', 'a']);
      expect(result.current.allSelected).toBe(true);
      await act(async () => result.current.toggleAll());
      expect(result.current.selection).toEqual([]);
    });

    it('stopEditing clears the selection; it does not come back next time', async () => {
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleItem('a'));
      await act(async () => result.current.stopEditing());
      expect(result.current.editing).toBe(false);
      await act(async () => result.current.startEditing());
      expect(result.current.selection).toEqual([]);
    });

    it('a series unsaved elsewhere drops out of the selection', async () => {
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleAll());
      await act(async () => useSavesStore.getState().toggle('a'));
      expect(result.current.selection).toEqual(['b', 'c']);
    });

    it('there is nothing to edit on an empty list: Edit mode is off', async () => {
      useSavesStore.setState({ savedIds: {}, savedMeta: {} });
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      expect(result.current.editing).toBe(false);
      expect(result.current.allSelected).toBe(false);
    });

    it('Android Back leaves Edit mode (and is only claimed while editing)', async () => {
      const handlers: (() => boolean | null | undefined)[] = [];
      const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
        handlers.push(handler as () => boolean | null | undefined);
        return { remove: jest.fn() };
      });
      const { result } = await setup();
      expect(handlers).toHaveLength(0);
      await act(async () => result.current.startEditing());
      expect(handlers).toHaveLength(1);
      let handled: boolean | null | undefined = false;
      await act(async () => {
        handled = handlers[0]();
      });
      expect(handled).toBe(true);
      expect(result.current.editing).toBe(false);
      spy.mockRestore();
    });

    it('refreshes the feed once when the tab is focused (not on every render)', async () => {
      const { result } = await setup();
      expect(mockFeed.refetch).toHaveBeenCalledTimes(1);
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleItem('a'));
      expect(mockFeed.refetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('Remove and Undo', () => {
    it('removes the selection in grid order, one save sync per series, announced, and focuses the first card left', async () => {
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleItem('a'));
      await act(async () => result.current.toggleItem('b'));
      await act(async () => result.current.removeSelected());

      expect(ids(result)).toEqual(['c']);
      expect(useSavesStore.getState().savedIds).toEqual({ c: true });
      expect(result.current.selection).toEqual([]);
      expect(result.current.undo).toMatchObject({ count: 2 });
      expect(result.current.toast.message).toBe(MY_LIST_COPY.removed(2));
      expect(notify.mock.calls.map((call) => call.slice(0, 2))).toEqual(expect.arrayContaining([['save', 'a'], ['save', 'b']]));
      expect(notify).toHaveBeenCalledTimes(2);
    });

    it('removing with nothing selected does nothing', async () => {
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      await act(async () => result.current.removeSelected());
      expect(ids(result)).toHaveLength(3);
      expect(result.current.undo).toBeNull();
      expect(notify).not.toHaveBeenCalled();
    });

    it('removing the last series leaves Edit mode', async () => {
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleAll());
      await act(async () => result.current.removeSelected());
      expect(result.current.items).toEqual([]);
      expect(result.current.editing).toBe(false);
    });

    it('Undo puts them back with their original save times (same order), syncs, announces, and drops the toast', async () => {
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleItem('b'));
      await act(async () => result.current.removeSelected());
      notify.mockClear();

      await act(async () => result.current.undo?.run());
      expect(ids(result)).toEqual(['b', 'c', 'a']);
      expect(useSavesStore.getState().savedMeta.b).toEqual({ savedAt: SAVED_AT.b });
      expect(result.current.undo).toBeNull();
      expect(result.current.toast.message).toBe(MY_LIST_COPY.restored(1));
      expect(notify).toHaveBeenCalledTimes(1);
      expect(notify).toHaveBeenCalledWith('save', 'b', undefined);
    });

    it('Undo goes after the window, unless held; released, the window starts again', async () => {
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleItem('b'));
      await act(async () => result.current.removeSelected());
      await act(async () => {
        jest.advanceTimersByTime(MY_LIST_TIMING.undoMs - 1);
      });
      expect(result.current.undo).not.toBeNull();
      await act(async () => result.current.undo?.hold(true));
      await act(async () => {
        jest.advanceTimersByTime(MY_LIST_TIMING.undoMs * 4);
      });
      expect(result.current.undo).not.toBeNull();
      await act(async () => result.current.undo?.hold(false));
      await act(async () => {
        jest.advanceTimersByTime(MY_LIST_TIMING.undoMs);
      });
      expect(result.current.undo).toBeNull();
      expect(ids(result)).toEqual(['c', 'a']);
    });

    it('each removal gets a new Undo id and only the last removal can be undone', async () => {
      const { result } = await setup();
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleItem('b'));
      await act(async () => result.current.removeSelected());
      const first = result.current.undo?.id ?? 0;
      await act(async () => result.current.startEditing());
      await act(async () => result.current.toggleItem('c'));
      await act(async () => result.current.removeSelected());
      expect(result.current.undo?.id).toBe(first + 1);

      await act(async () => result.current.undo?.run());
      expect(ids(result)).toEqual(['c', 'a']);
    });
  });
});
