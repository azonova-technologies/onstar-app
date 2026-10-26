import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { fetchCollection, fetchGenreSeries, genrePageFrom } from '@/features/genre/genre-catalogue';
import {
  collectionGridResults,
  genreGridResults,
  useCollection,
  useGenreSeries,
} from '@/features/genre/use-genre-series';
import { createQueryClient } from '@/lib/query-client';
import { makeCatalogue } from '@/test-utils/series';
import type { GenrePage, GenreRequest, GenreSort } from '@/types/genre';

jest.mock('@/features/genre/genre-catalogue', () => ({
  ...jest.requireActual('@/features/genre/genre-catalogue'),
  fetchGenreSeries: jest.fn(),
  fetchCollection: jest.fn(),
}));

const fetchGenreMock = jest.mocked(fetchGenreSeries);
const fetchCollectionMock = jest.mocked(fetchCollection);
const realFetchCollection = jest.requireActual<typeof import('@/features/genre/genre-catalogue')>(
  '@/features/genre/genre-catalogue',
).fetchCollection;

/** 70 Romance series: more than two pages of 30. */
const CATALOGUE = makeCatalogue(70, { genre: 'romance' });
const fromCatalogue = async (request: GenreRequest) => genrePageFrom(CATALOGUE, request);

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let client = createQueryClient();

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const pageIds = (pages: readonly GenrePage[] | undefined) =>
  (pages ?? []).flatMap((page) => page.items.map((series) => series.id));

describe('useGenreSeries', () => {
  beforeEach(() => {
    fetchGenreMock.mockReset();
    fetchGenreMock.mockImplementation(fromCatalogue);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('stays idle for an unknown genre', async () => {
    const { result } = await renderHook(() => useGenreSeries('nope', 'popular'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(fetchGenreMock).not.toHaveBeenCalled();
  });

  it('is loading, then has the first 30 with the total', async () => {
    // Hold the first answer so "loading" can't be skipped on a busy machine (it raced under a full run).
    let release: () => void = () => undefined;
    fetchGenreMock.mockImplementationOnce(
      (request) => new Promise((resolve) => (release = () => resolve(genrePageFrom(CATALOGUE, request)))),
    );
    const { result } = await renderHook(() => useGenreSeries('romance', 'popular'), { wrapper });
    expect(result.current.isPending).toBe(true);
    await act(async () => release());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages[0].items).toHaveLength(30);
    expect(result.current.data?.pages[0].total).toBe(70);
    expect(fetchGenreMock).toHaveBeenCalledWith({ genreId: 'romance', sort: 'popular', cursor: null });
  });

  it('loads the next pages until the end', async () => {
    const { result } = await renderHook(() => useGenreSeries('romance', 'popular'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // TanStack re-renders only for result fields that were read, as the screen reads `data`.
    expect(result.current.data?.pages).toHaveLength(1);

    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(3));

    expect(pageIds(result.current.data?.pages)).toHaveLength(70);
    expect(new Set(pageIds(result.current.data?.pages)).size).toBe(70);
    expect(result.current.hasNextPage).toBe(false);
    expect(fetchGenreMock).toHaveBeenLastCalledWith({ genreId: 'romance', sort: 'popular', cursor: '60' });
  });

  it('keeps the previous sort on screen while the next one loads', async () => {
    let release: () => void = () => {};
    const { result, rerender } = await renderHook(
      ({ sort }: { sort: GenreSort }) => useGenreSeries('romance', sort),
      { wrapper, initialProps: { sort: 'popular' } },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const before = pageIds(result.current.data?.pages);

    fetchGenreMock.mockImplementationOnce(
      (request) => new Promise((resolve) => (release = () => resolve(genrePageFrom(CATALOGUE, request)))),
    );
    await rerender({ sort: 'newest' });

    expect(result.current.isPlaceholderData).toBe(true);
    expect(genreGridResults(result.current).isSettled).toBe(false);
    expect(pageIds(result.current.data?.pages)).toEqual(before);

    await act(async () => release());
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
    expect(pageIds(result.current.data?.pages)).not.toEqual(before);
    expect(genreGridResults(result.current).isSettled).toBe(true);
  });

  it('never lets a slow older sort replace a newer one', async () => {
    let releaseOld: () => void = () => {};
    fetchGenreMock.mockImplementationOnce(
      (request) => new Promise((resolve) => (releaseOld = () => resolve(genrePageFrom(CATALOGUE, request)))),
    );
    const { result, rerender } = await renderHook(
      ({ sort }: { sort: GenreSort }) => useGenreSeries('romance', sort),
      { wrapper, initialProps: { sort: 'popular' } },
    );

    await rerender({ sort: 'completed' });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => releaseOld());

    const shown = result.current.data?.pages[0];
    expect(shown?.total).toBe(CATALOGUE.filter((series) => series.status === 'completed').length);
    expect(shown?.items.every((series) => series.status === 'completed')).toBe(true);
  });

  it('reports a failed first page as an error with nothing shown', async () => {
    fetchGenreMock.mockRejectedValue(new Error('offline'));
    const { result } = await renderHook(() => useGenreSeries('romance', 'popular'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    const grid = genreGridResults(result.current);
    expect([grid.isError, grid.cards.length, grid.isFetchNextPageError]).toEqual([true, 0, false]);
  });

  it('keeps loaded posters when a later page fails', async () => {
    const { result } = await renderHook(() => useGenreSeries('romance', 'popular'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    fetchGenreMock.mockRejectedValueOnce(new Error('offline'));
    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() => expect(result.current.isFetchNextPageError).toBe(true));

    const grid = genreGridResults(result.current);
    expect(grid.isFetchNextPageError).toBe(true);
    expect(grid.isError).toBe(false);
    expect(grid.cards).toHaveLength(30);
    expect(grid.cards[0].accessibleSubtitle).toBe('60 episodes');
  });
});

describe('useCollection', () => {
  beforeEach(() => {
    fetchCollectionMock.mockReset();
    fetchCollectionMock.mockImplementation(realFetchCollection);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('stays idle for an unknown rail', async () => {
    const { result } = await renderHook(() => useCollection('nope'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(fetchCollectionMock).not.toHaveBeenCalled();
  });

  it('loads a rail as cards', async () => {
    const { result } = await renderHook(() => useCollection('trending'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const grid = collectionGridResults(result.current);
    expect(grid.cards[0].rank).toBe(1);
    expect(grid.total).toBe(grid.cards.length);
    expect(grid.isSettled).toBe(true);
  });
});
