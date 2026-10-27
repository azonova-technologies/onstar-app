import type { SeriesCardModel, Series } from '@/types/home';
import type { GenreId, TasteOption } from '@/types/taste-picker';

/** One page of a paged list — the shape the future catalogue API returns. */
export type Page<T> = {
  items: readonly T[];
  /** Items across every page. */
  total: number;
  /** Opaque; null on the last page. */
  nextCursor: string | null;
};

/** Wireframe 2.5 chips, single choice (decision C). */
export type GenreSort = 'popular' | 'newest' | 'completed';

export type GenreSortChip = {
  id: GenreSort;
  label: string;
};

export type GenreRequest = {
  genreId: GenreId;
  sort: GenreSort;
  /** Null for the first page. */
  cursor: string | null;
};

/** A page of one genre, with its display name so the API can own genre names later (decision O). */
export type GenrePage = Page<Series> & {
  genre: TasteOption<GenreId>;
};

/** Home rails with a "See all" page (decision A). Genre rails use `/genre/[id]` instead. */
export type CollectionId = 'continue-watching' | 'trending' | 'new-releases';

export type CollectionRequest = {
  collectionId: CollectionId;
  cursor: string | null;
};

/** A page of a Home rail, already shaped as cards (progress, rank, subtitle as on Home). */
export type CollectionPage = Page<SeriesCardModel> & {
  title: string;
};

/** What the shared grid screen needs from either query. */
export type GridResults = {
  cards: readonly SeriesCardModel[];
  total: number;
  /** First page still loading, nothing to show yet. */
  isPending: boolean;
  /** The first page failed and nothing is on screen. */
  isError: boolean;
  /** Results for the current request are in (not the previous request's placeholder). */
  isSettled: boolean;
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  refetch: () => void;
  fetchNextPage: () => void;
};
