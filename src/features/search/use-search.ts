import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { TRENDING_SEARCHES_QUERY_KEY } from '@/constants/search';
import {
  fetchSearch,
  fetchTrendingSearches,
  isSearchableQuery,
  searchQueryKey,
} from '@/features/search/search-catalogue';
import type { SearchFilter, SearchPage } from '@/types/search';

/**
 * Results for the debounced query, 20 at a time. Idle for an empty query. While the next
 * query loads, the previous results stay on screen (`isPlaceholderData`), so the list
 * doesn't flash empty between keystrokes (decision C).
 */
export function useSearchResults(query: string, filter: SearchFilter) {
  return useInfiniteQuery({
    queryKey: searchQueryKey(query, filter),
    queryFn: ({ pageParam }) => fetchSearch({ query, filter, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: SearchPage) => lastPage.nextCursor,
    enabled: isSearchableQuery(query),
    placeholderData: keepPreviousData,
  });
}

export function useTrendingSearches() {
  return useQuery({ queryKey: TRENDING_SEARCHES_QUERY_KEY, queryFn: fetchTrendingSearches });
}
