import { Layout } from '@/constants/theme';

/** Wireframe 2.5: "Infinite scroll, 30 series per page." Shared by See all. */
export const GENRE_PAGE_SIZE = 30;

export const GENRE_QUERY_KEY = 'genre' as const;
export const COLLECTION_QUERY_KEY = 'collection' as const;

/** URL search params of `/genre/[id]` (decision F). Popular has no param. */
export const GENRE_PARAMS = {
  sort: 'sort',
} as const;

export const GENRE_COPY = {
  back: 'Back',
  search: 'Search',
  sortLabel: 'Sort series',
  sortPopular: 'Popular',
  sortNewest: 'Newest',
  sortCompleted: 'Completed',
  breadcrumbLabel: 'Breadcrumb',
  home: 'Home',
  episodesLong: (count: number) => `${count} ${count === 1 ? 'episode' : 'episodes'}`,
  seriesCount: (count: number) => (count === 1 ? '1 series' : `${count} series`),
  loading: (title: string) => `Loading ${title}`,
  loadingMore: 'Loading more series',
  errorTitle: (title: string) => `Couldn’t load ${title}`,
  errorBody: 'Check your connection and try again.',
  nextPageError: 'Couldn’t load more series.',
  retry: 'Try again',
  emptyGenre: (genre: string) => `No ${genre} series yet.`,
  browseAll: 'Browse all series',
  emptyCompleted: (genre: string) => `No completed ${genre} series yet.`,
  emptyCollection: 'Nothing here yet.',
  showPopular: 'Show popular',
  genreNotFound: 'Genre not found',
  collectionNotFound: 'Page not found',
  notFoundBody: 'This page doesn’t exist or has moved.',
  goHome: 'Go to Home',
} as const;

export const GENRE_LAYOUT = {
  /** Phones: exactly 3 columns (wireframe 2.5). */
  mobileColumns: 3,
  /** Desktop grids share Home's five-across density (`HOME_LAYOUT.wideColumns`). */
  minWidePosterWidth: 140,
  maxColumns: 5,
  rowGap: 16,
  headerHeight: 56,
  titleFontSize: 18,
  wideTitleFontSize: 28,
  breadcrumbFontSize: 13,
  bodyFontSize: 15,
  messageTitleFontSize: 17,
  sectionGap: 16,
  minTouchTarget: Layout.minTouchTarget,
  iconSize: 22,
} as const;
