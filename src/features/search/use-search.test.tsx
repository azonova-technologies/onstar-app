import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { SEARCH_LIMITS } from '@/constants/search';
import { fetchSearch } from '@/features/search/search-catalogue';
import { useSearchResults, useTrendingSearches } from '@/features/search/use-search';
import { createQueryClient } from '@/lib/query-client';
import type { SearchFilter, SearchPage } from '@/types/search';

jest.mock('@/features/search/search-catalogue', () => ({
  ...jest.requireActual('@/features/search/search-catalogue'),
  fetchSearch: jest.fn(),
}));

const fetchSearchMock = jest.mocked(fetchSearch);
const realFetchSearch = jest.requireActual<typeof import('@/features/search/search-catalogue')>(
  '@/features/search/search-catalogue',
).fetchSearch;

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let client = createQueryClient();

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const titles = (pages: readonly SearchPage[] | undefined) =>
  (pages ?? []).flatMap((page) => page.items.map((item) => item.series.title));

describe('useSearchResults', () => {
  beforeEach(() => {
    fetchSearchMock.mockReset();
    fetchSearchMock.mockImplementation(realFetchSearch);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('stays idle for an empty query', async () => {
    const { result } = await renderHook(() => useSearchResults('  ', 'all'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(fetchSearchMock).not.toHaveBeenCalled();
  });

  it('returns matches with the total', async () => {
    const { result } = await renderHook(() => useSearchResults('revenge', 'all'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages[0].total).toBeGreaterThan(0);
    expect(titles(result.current.data?.pages)).toContain('Return of the Heiress');
  });

  it('pages 20 at a time', async () => {
    const { result } = await renderHook(() => useSearchResults('e', 'all'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages[0].items.length).toBeLessThanOrEqual(SEARCH_LIMITS.pageSize);
  });

  it('keeps the previous results on screen while the next query loads', async () => {
    let release: () => void = () => {};
    const { result, rerender } = await renderHook(
      ({ query, filter }: { query: string; filter: SearchFilter }) => useSearchResults(query, filter),
      { wrapper, initialProps: { query: 'revenge', filter: 'all' } },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const before = titles(result.current.data?.pages);

    fetchSearchMock.mockImplementationOnce(
      (request) => new Promise((resolve) => (release = () => resolve(realFetchSearch(request)))),
    );
    await rerender({ query: 'naagin', filter: 'all' });

    expect(result.current.isPlaceholderData).toBe(true);
    expect(titles(result.current.data?.pages)).toEqual(before);

    await act(async () => release());
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
    expect(titles(result.current.data?.pages)).toEqual(['Naagin’s Promise']);
  });

  it('never lets a slow older answer replace a newer query', async () => {
    let releaseOld: () => void = () => {};
    fetchSearchMock.mockImplementationOnce(
      (request) => new Promise((resolve) => (releaseOld = () => resolve(realFetchSearch(request)))),
    );
    const { result, rerender } = await renderHook(({ query }: { query: string }) => useSearchResults(query, 'all'), {
      wrapper,
      initialProps: { query: 'revenge' },
    });

    await rerender({ query: 'naagin' });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => releaseOld());

    expect(titles(result.current.data?.pages)).toEqual(['Naagin’s Promise']);
  });

  it('reports errors', async () => {
    fetchSearchMock.mockRejectedValue(new Error('offline'));
    const { result } = await renderHook(() => useSearchResults('revenge', 'all'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useTrendingSearches', () => {
  beforeEach(() => {
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('loads five queries', async () => {
    const { result } = await renderHook(() => useTrendingSearches(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(SEARCH_LIMITS.trendingCount);
  });
});
