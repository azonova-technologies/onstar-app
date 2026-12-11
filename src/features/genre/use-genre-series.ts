import { type InfiniteData, keepPreviousData, useInfiniteQuery, type UseInfiniteQueryResult } from '@tanstack/react-query';

import {
  ALL_SERIES_QUERY_KEY,
  collectionQueryKey,
  fetchAllSeries,
  fetchCollection,
  fetchGenreSeries,
  genreCard,
  genreQueryKey,
  isCollectionId,
  isGenreId,
} from '@/features/genre/genre-catalogue';
import type { CollectionPage, GenrePage, GenreSort, GridResults, Page } from '@/types/genre';
import type { SeriesCardModel } from '@/types/home';

/**
 * One genre, 30 at a time (decision E). Idle for an unknown genre. While another sort loads,
 * the previous sort's posters stay on screen (`isPlaceholderData`) instead of flashing empty.
 */
export function useGenreSeries(genreId: string, sort: GenreSort) {
  return useInfiniteQuery({
    queryKey: genreQueryKey(genreId, sort),
    queryFn: ({ pageParam }) => {
      if (!isGenreId(genreId)) throw new Error(`Unknown genre: ${genreId}`);
      return fetchGenreSeries({ genreId, sort, cursor: pageParam });
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: GenrePage) => lastPage.nextCursor,
    enabled: isGenreId(genreId),
    placeholderData: keepPreviousData,
  });
}

/** A Home rail's "See all" page, 30 at a time. Idle for an unknown rail. */
export function useCollection(collectionId: string) {
  return useInfiniteQuery({
    queryKey: collectionQueryKey(collectionId),
    queryFn: ({ pageParam }) => {
      if (!isCollectionId(collectionId)) throw new Error(`Unknown collection: ${collectionId}`);
      return fetchCollection({ collectionId, cursor: pageParam });
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: CollectionPage) => lastPage.nextCursor,
    enabled: isCollectionId(collectionId),
  });
}

/** Categories' "All series": the whole catalogue, 30 at a time. */
export function useAllSeries() {
  return useInfiniteQuery({
    queryKey: ALL_SERIES_QUERY_KEY,
    queryFn: ({ pageParam }) => fetchAllSeries(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: CollectionPage) => lastPage.nextCursor,
  });
}

const identity = (card: SeriesCardModel) => card;

/** Flattens either query into what the shared grid screen draws. */
export function gridResultsFrom<TPage extends Page<TItem>, TItem>(
  query: UseInfiniteQueryResult<InfiniteData<TPage>>,
  toCard: (item: TItem) => SeriesCardModel,
): GridResults {
  const cards = query.data?.pages.flatMap((page) => page.items.map(toCard)) ?? [];
  return {
    cards,
    total: query.data?.pages[0]?.total ?? 0,
    isPending: query.isPending,
    isError: query.isError && cards.length === 0,
    isSettled: query.isSuccess && !query.isPlaceholderData,
    hasNextPage: query.hasNextPage,
    isFetching: query.isFetching,
    isFetchingNextPage: query.isFetchingNextPage,
    isFetchNextPageError: query.isFetchNextPageError,
    refetch: () => {
      query.refetch();
    },
    fetchNextPage: () => {
      query.fetchNextPage();
    },
  };
}

export const genreGridResults = (query: ReturnType<typeof useGenreSeries>) => gridResultsFrom(query, genreCard);
export const collectionGridResults = (query: ReturnType<typeof useCollection>) => gridResultsFrom(query, identity);
export const allSeriesGridResults = (query: ReturnType<typeof useAllSeries>) => gridResultsFrom(query, identity);
