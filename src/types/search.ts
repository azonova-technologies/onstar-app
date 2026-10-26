import type { Series } from '@/types/home';
import type { LanguageId } from '@/types/taste-picker';

/**
 * One chip of the 2.4 filter row. The language chip carries the language it filters on
 * (the viewer's first saved language, else Hindi), so the URL and query key stay plain strings.
 */
export type SearchFilter = 'all' | 'completed' | 'new' | LanguageId;

/** Where the query matched; higher ranks first (decision B). */
export type SearchMatchTier = 'title-start' | 'title' | 'tag' | 'cast' | 'words';

export type SearchResult = {
  series: Series;
  tier: SearchMatchTier;
};

export type SearchRequest = {
  /** What the viewer typed (trimmed or not); normalised inside the search. */
  query: string;
  filter: SearchFilter;
  /** Opaque; null for the first page. */
  cursor: string | null;
};

/** One page of results — the shape a future search API returns. */
export type SearchPage = {
  items: readonly SearchResult[];
  /** Matches across every page, for "[N] results". */
  total: number;
  nextCursor: string | null;
};

export type SearchFilterChip = {
  id: SearchFilter;
  label: string;
};
