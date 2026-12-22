import { HOME_COPY } from '@/constants/home';
import { SEARCH_COPY, SEARCH_LIMITS, SEARCH_QUERY_KEY } from '@/constants/search';
import { DEFAULT_LANGUAGE_IDS, LANGUAGES } from '@/constants/taste-picker';
import { loadCatalogue } from '@/features/catalogue/catalogue';
import { catalogueSource } from '@/lib/catalogue-source';
import { MOCK_TRENDING_SEARCHES } from '@/data/mock-search';
import { genreLabel, languageLabel } from '@/features/home/home-feed';
import { pageOf } from '@/lib/paging';
import type { Series } from '@/types/home';
import type {
  SearchFilter,
  SearchFilterChip,
  SearchMatchTier,
  SearchPage,
  SearchRequest,
  SearchResult,
} from '@/types/search';
import type { LanguageId } from '@/types/taste-picker';

/**
 * Single data entry point for Search. Today it searches the sample catalogue; later the body
 * becomes the API / Supabase call and nothing else changes.
 */
export async function fetchSearch({ query, filter, cursor }: SearchRequest): Promise<SearchPage> {
  const { catalogue } = await loadCatalogue();
  const results = searchCatalogue(catalogue, query, filter);
  return pageOfResults(results, cursor, SEARCH_LIMITS.pageSize);
}

/**
 * Popular queries for the idle screen (decision E). Live: the admin-managed `search_suggestions` table, in
 * `position` order; none means the section stays hidden. Sample mode (tests, `EXPO_PUBLIC_CATALOGUE_SOURCE=mock`)
 * keeps the bundled list.
 */
export async function fetchTrendingSearches(): Promise<readonly string[]> {
  if (catalogueSource() === 'mock') return MOCK_TRENDING_SEARCHES.slice(0, SEARCH_LIMITS.trendingCount);
  // Loaded on demand, like the catalogue: sample mode and unit tests never need the client.
  const { supabase } = await import('@/lib/supabase');
  const { data, error } = await supabase
    .from('search_suggestions')
    .select('term')
    .order('position', { ascending: true })
    .limit(SEARCH_LIMITS.trendingCount);
  if (error) throw new Error(`Couldn't load trending searches: ${error.message}`);
  return ((data ?? []) as { term: string }[]).map((row) => row.term);
}

/** Query key per normalised query + filter, so a slow older answer can't fill a newer search (decision C). */
export function searchQueryKey(query: string, filter: SearchFilter) {
  return [SEARCH_QUERY_KEY, { query: normaliseSearchText(query), filter }] as const;
}

// NOTE: Hermes builds without full Intl may lack `normalize`; accents are then just kept.
function stripAccents(text: string): string {
  try {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '');
  } catch {
    return text;
  }
}

/**
 * Lower case, no accents, no apostrophes ("CEO’s" → "ceos"), every other symbol becomes one
 * space. Latin letters, digits and the Indic scripts (U+0900–U+0DFF) are kept.
 */
export function normaliseSearchText(text: string): string {
  return stripAccents(text)
    .toLowerCase()
    .replace(/['’‘`]/g, '')
    .replace(/[^a-z0-9ऀ-෿]+/g, ' ')
    .trim();
}

export function isSearchableQuery(query: string): boolean {
  return normaliseSearchText(query).length >= SEARCH_LIMITS.minQueryLength;
}

const TIER_ORDER: readonly SearchMatchTier[] = ['title-start', 'title', 'tag', 'cast', 'words'];

/**
 * Where a normalised query matches (decision B): title start > title > genre or tag > cast.
 * A multi-word query whose words are spread over different fields ("ceo romance") still
 * matches, ranked last. Null = no match.
 */
export function matchTier(series: Series, normalisedQuery: string): SearchMatchTier | null {
  if (!normalisedQuery) return null;
  const title = normaliseSearchText(series.title);
  const labels = [genreLabel(series.genre), ...series.tags].map(normaliseSearchText);
  const cast = series.cast.map(normaliseSearchText);

  if (title.startsWith(normalisedQuery)) return 'title-start';
  if (title.includes(normalisedQuery)) return 'title';
  if (labels.some((label) => label.includes(normalisedQuery))) return 'tag';
  if (cast.some((name) => name.includes(normalisedQuery))) return 'cast';

  const words = normalisedQuery.split(' ');
  if (words.length < 2) return null;
  const haystack = [title, ...labels, ...cast].join(' ');
  return words.every((word) => haystack.includes(word)) ? 'words' : null;
}

export function matchesFilter(series: Series, filter: SearchFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'completed':
      return series.status === 'completed';
    case 'new':
      return series.isNew;
    default:
      return series.language === filter;
  }
}

/** Matching series, best first; ties go to the most liked, then A–Z. */
export function searchCatalogue(
  catalogue: readonly Series[],
  query: string,
  filter: SearchFilter,
): SearchResult[] {
  const normalised = normaliseSearchText(query);
  if (normalised.length < SEARCH_LIMITS.minQueryLength) return [];

  const results: SearchResult[] = [];
  for (const series of catalogue) {
    if (!matchesFilter(series, filter)) continue;
    const tier = matchTier(series, normalised);
    if (tier) results.push({ series, tier });
  }

  return results.sort(
    (a, b) =>
      TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) ||
      b.series.likeCount - a.series.likeCount ||
      a.series.title.localeCompare(b.series.title),
  );
}

/** Cursor = offset as a string. A missing or bad cursor starts from the top. */
export function pageOfResults(results: readonly SearchResult[], cursor: string | null, pageSize: number): SearchPage {
  return pageOf(results, cursor, pageSize);
}

/** "60 eps · Revenge · Hindi" (wireframe 2.4). */
export function searchResultMeta(series: Series): string {
  return [HOME_COPY.episodeCount(series.releasedEpisodeCount), genreLabel(series.genre), languageLabel(series.language)].join(
    HOME_COPY.metaSeparator,
  );
}

/** The language chip: the viewer's first saved language, else Hindi (the 1.5 default). */
export function filterLanguage(savedLanguages: readonly LanguageId[] | undefined): LanguageId {
  return savedLanguages?.[0] ?? DEFAULT_LANGUAGE_IDS[0];
}

/** Wireframe 2.4 order: All · Completed · [language] · New. */
export function searchFilterChips(language: LanguageId): SearchFilterChip[] {
  return [
    { id: 'all', label: SEARCH_COPY.filterAll },
    { id: 'completed', label: SEARCH_COPY.filterCompleted },
    { id: language, label: languageLabel(language) },
    { id: 'new', label: SEARCH_COPY.filterNew },
  ];
}

const LANGUAGE_IDS: readonly string[] = LANGUAGES.map((language) => language.id);

/** URL `filter` param → a filter. Unknown values fall back to All. */
export function parseSearchFilter(raw: string | undefined): SearchFilter {
  if (raw === 'completed' || raw === 'new') return raw;
  if (raw && LANGUAGE_IDS.includes(raw)) return raw as LanguageId;
  return 'all';
}
