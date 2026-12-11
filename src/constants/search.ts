import { Layout } from '@/constants/theme';

export const SEARCH_COPY = {
  heading: 'Search',
  fieldLabel: 'Search',
  placeholder: 'Search series, genres, actors',
  cancel: 'Cancel',
  back: 'Back to search',
  clearQuery: 'Clear search',
  recent: 'Recent',
  clearRecent: 'Clear',
  clearRecentLabel: 'Clear recent searches',
  removeRecentLabel: (query: string) => `Remove ${query} from recent searches`,
  trending: 'Trending searches',
  browseGenres: 'Browse genres',
  /** First tile of the Categories filter. */
  allGenres: 'All',
  filtersLabel: 'Filter results',
  filterAll: 'All',
  filterCompleted: 'Completed',
  filterNew: 'New',
  resultCount: (count: number) => (count === 1 ? '1 result' : `${count} results`),
  noResults: (query: string) => `No results for “${query}”`,
  noResultsHint: 'Try another word, or browse below.',
  searching: 'Searching',
  loadingMore: 'Loading more results',
  errorTitle: 'Couldn’t search right now',
  errorBody: 'Check your connection and try again.',
  retry: 'Try again',
  playLabel: (title: string) => `Play EP 1 of ${title}`,
} as const;

export const SEARCH_TIMING = {
  /** Wireframe 2.3: "Results appear as you type (300 ms debounce)". */
  debounceMs: 300,
} as const;

export const SEARCH_LIMITS = {
  /** Characters needed after trimming before a search runs (decision B). */
  minQueryLength: 1,
  pageSize: 20,
  /** Recent chips kept (decision D). */
  maxRecent: 8,
  /** Wireframe draws exactly five trending rows (decision E). */
  trendingCount: 5,
} as const;

export const SEARCH_QUERY_KEY = 'search' as const;
export const TRENDING_SEARCHES_QUERY_KEY = ['trending-searches'] as const;

/** URL search params of `/search` (decision A). */
export const SEARCH_PARAMS = {
  query: 'q',
  filter: 'filter',
} as const;

export const SEARCH_LAYOUT = {
  /** Desktop column (decision I); phones use the full width. */
  wideMaxWidth: 720,
  mobileGutter: 16,
  wideGutter: 24,
  fieldHeight: Layout.minTouchTarget,
  fieldRadius: 10,
  fieldBorderWidth: 1.5,
  fieldFontSize: 16,
  iconSize: 18,
  sectionGap: 24,
  sectionTitleFontSize: 17,
  bodyFontSize: 15,
  smallFontSize: 13,
  linkFontSize: 14,
  minTouchTarget: Layout.minTouchTarget,
  chipGap: 8,
  trendingRankWidth: 28,
  genreColumnsMobile: 2,
  genreColumnsWide: 4,
  genreTileAspectRatio: 2.6,
  genreTileRadius: 8,
  genreTileFontSize: 14,
  genreGap: 10,
  resultPosterWidth: 64,
  resultTitleFontSize: 16,
  resultGap: 12,
  resultRowPadding: 12,
  playIconSize: 20,
  closeIconSize: 14,
} as const;
