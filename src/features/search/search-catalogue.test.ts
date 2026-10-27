import { SEARCH_LIMITS } from '@/constants/search';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { MOCK_TRENDING_SEARCHES } from '@/data/mock-search';
import {
  fetchSearch,
  fetchTrendingSearches,
  filterLanguage,
  isSearchableQuery,
  matchesFilter,
  matchTier,
  normaliseSearchText,
  pageOfResults,
  parseSearchFilter,
  searchCatalogue,
  searchFilterChips,
  searchQueryKey,
  searchResultMeta,
} from '@/features/search/search-catalogue';
import type { Series } from '@/types/home';

const series = (overrides: Partial<Series>): Series => ({
  id: 'id',
  title: 'Title',
  genre: 'romance',
  language: 'hindi',
  episodeCount: 60,
  releasedEpisodeCount: 60,
  status: 'completed',
  hook: 'Hook',
  synopsis: 'Synopsis',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 0,
  tags: [],
  cast: [],
  isNew: false,
  publishedAt: '2026-01-01',
  ...overrides,
});

const ids = (results: readonly { series: { id: string } }[]) => results.map((result) => result.series.id);

describe('normaliseSearchText', () => {
  it('lower-cases, trims and collapses symbols into single spaces', () => {
    expect(normaliseSearchText('  Saas   vs. BAHU!  ')).toBe('saas vs bahu');
  });

  it('drops apostrophes so “CEO’s” matches “ceos” and “ceo”', () => {
    expect(normaliseSearchText('The CEO’s Secret Bride')).toBe('the ceos secret bride');
    expect(normaliseSearchText("Naagin's")).toBe('naagins');
  });

  it('removes accents', () => {
    expect(normaliseSearchText('Café Señorita')).toBe('cafe senorita');
  });

  it('keeps Indic scripts', () => {
    expect(normaliseSearchText('बदला')).toBe('बदला');
  });
});

describe('isSearchableQuery', () => {
  it('needs at least one character after trimming', () => {
    expect(isSearchableQuery('')).toBe(false);
    expect(isSearchableQuery('   ')).toBe(false);
    expect(isSearchableQuery('?!')).toBe(false);
    expect(isSearchableQuery('a')).toBe(true);
  });
});

describe('matchTier', () => {
  const bride = series({
    title: 'The CEO’s Secret Bride',
    genre: 'romance',
    tags: ['contract marriage'],
    cast: ['Avery Kapoor'],
  });

  it('ranks a title start first', () => {
    expect(matchTier(bride, 'the ceo')).toBe('title-start');
  });

  it('matches inside the title', () => {
    expect(matchTier(bride, 'secret')).toBe('title');
    expect(matchTier(bride, 'ceo')).toBe('title');
  });

  it('matches the genre label and tags', () => {
    expect(matchTier(bride, 'romance')).toBe('tag');
    expect(matchTier(bride, 'contract')).toBe('tag');
  });

  it('matches cast names', () => {
    expect(matchTier(bride, 'avery')).toBe('cast');
    expect(matchTier(bride, 'kapoor')).toBe('cast');
  });

  it('matches words spread over different fields, ranked last', () => {
    expect(matchTier(bride, 'ceo romance')).toBe('words');
    expect(matchTier(bride, 'avery bride')).toBe('words');
  });

  it('returns null when nothing matches', () => {
    expect(matchTier(bride, 'zombie')).toBeNull();
    expect(matchTier(bride, 'ceo zombie')).toBeNull();
    expect(matchTier(bride, '')).toBeNull();
  });
});

describe('matchesFilter', () => {
  it('applies each chip', () => {
    const done = series({ status: 'completed', language: 'hindi', isNew: false });
    const fresh = series({ status: 'ongoing', language: 'tamil', isNew: true });
    expect([matchesFilter(done, 'all'), matchesFilter(fresh, 'all')]).toEqual([true, true]);
    expect([matchesFilter(done, 'completed'), matchesFilter(fresh, 'completed')]).toEqual([true, false]);
    expect([matchesFilter(done, 'new'), matchesFilter(fresh, 'new')]).toEqual([false, true]);
    expect([matchesFilter(done, 'tamil'), matchesFilter(fresh, 'tamil')]).toEqual([false, true]);
  });
});

describe('searchCatalogue', () => {
  const catalogue = [
    series({ id: 'cast-match', title: 'Quiet Storm', cast: ['Raven Shah'], likeCount: 900 }),
    series({ id: 'tag-match', title: 'Blood Oath', tags: ['raven'], likeCount: 10 }),
    series({ id: 'title-inside', title: 'The Raven', likeCount: 5 }),
    series({ id: 'title-start-popular', title: 'Raven Queen', likeCount: 50 }),
    series({ id: 'title-start', title: 'Raven Rising', likeCount: 20 }),
    series({ id: 'no-match', title: 'Monsoon' }),
  ];

  it('ranks title start > title > tag > cast, then by likes', () => {
    expect(ids(searchCatalogue(catalogue, 'raven', 'all'))).toEqual([
      'title-start-popular',
      'title-start',
      'title-inside',
      'tag-match',
      'cast-match',
    ]);
  });

  it('breaks full ties alphabetically', () => {
    const tied = [series({ id: 'b', title: 'Raven B' }), series({ id: 'a', title: 'Raven A' })];
    expect(ids(searchCatalogue(tied, 'raven', 'all'))).toEqual(['a', 'b']);
  });

  it('is case- and accent-insensitive', () => {
    expect(ids(searchCatalogue(catalogue, 'RÄVEN qUEEN', 'all'))).toEqual(['title-start-popular']);
  });

  it('applies the filter before matching', () => {
    const mixed = [
      series({ id: 'hindi', title: 'Raven', language: 'hindi' }),
      series({ id: 'tamil', title: 'Raven', language: 'tamil' }),
    ];
    expect(ids(searchCatalogue(mixed, 'raven', 'tamil'))).toEqual(['tamil']);
  });

  it('returns nothing for an empty query', () => {
    expect(searchCatalogue(catalogue, '  ', 'all')).toEqual([]);
  });

  it('finds every sample series by its own title, a tag and a cast member', () => {
    for (const entry of MOCK_HOME_FEED.catalogue) {
      expect(ids(searchCatalogue(MOCK_HOME_FEED.catalogue, entry.title, 'all'))).toContain(entry.id);
      expect(ids(searchCatalogue(MOCK_HOME_FEED.catalogue, entry.tags[0], 'all'))).toContain(entry.id);
      expect(ids(searchCatalogue(MOCK_HOME_FEED.catalogue, entry.cast[0], 'all'))).toContain(entry.id);
    }
  });

  it('gives every trending query at least one result', () => {
    for (const query of MOCK_TRENDING_SEARCHES) {
      expect(searchCatalogue(MOCK_HOME_FEED.catalogue, query, 'all').length).toBeGreaterThan(0);
    }
  });
});

describe('pageOfResults', () => {
  const results = Array.from({ length: 5 }, (_, index) => ({ series: series({ id: `s${index}` }), tier: 'title' as const }));

  it('pages with an offset cursor and reports the total', () => {
    const first = pageOfResults(results, null, 2);
    expect(ids(first.items)).toEqual(['s0', 's1']);
    expect(first.total).toBe(5);
    expect(first.nextCursor).toBe('2');

    const last = pageOfResults(results, '4', 2);
    expect(ids(last.items)).toEqual(['s4']);
    expect(last.nextCursor).toBeNull();
  });

  it('starts from the top for a bad cursor', () => {
    expect(ids(pageOfResults(results, 'nonsense', 2).items)).toEqual(['s0', 's1']);
    expect(ids(pageOfResults(results, '-3', 2).items)).toEqual(['s0', 's1']);
  });
});

describe('fetchSearch and fetchTrendingSearches', () => {
  it('searches the sample catalogue one page at a time', async () => {
    const page = await fetchSearch({ query: 'revenge', filter: 'all', cursor: null });
    expect(page.total).toBeGreaterThan(0);
    expect(page.items.length).toBeLessThanOrEqual(SEARCH_LIMITS.pageSize);
    expect(page.items.every((item) => item.tier !== null)).toBe(true);
  });

  it('returns exactly five trending queries', async () => {
    expect(await fetchTrendingSearches()).toHaveLength(SEARCH_LIMITS.trendingCount);
  });
});

describe('labels, chips and params', () => {
  it('formats the result meta line', () => {
    expect(searchResultMeta(series({ episodeCount: 60, genre: 'revenge', language: 'hindi' }))).toBe(
      '60 eps · Revenge · Hindi',
    );
  });

  it('uses the first saved language for the chip, else Hindi', () => {
    expect(filterLanguage(['tamil', 'hindi'])).toBe('tamil');
    expect(filterLanguage([])).toBe('hindi');
    expect(filterLanguage(undefined)).toBe('hindi');
  });

  it('builds the chips in wireframe order', () => {
    expect(searchFilterChips('hindi').map((chip) => chip.label)).toEqual(['All', 'Completed', 'Hindi', 'New']);
    expect(searchFilterChips('tamil')[2]).toEqual({ id: 'tamil', label: 'Tamil' });
  });

  it('parses the URL filter, falling back to All', () => {
    expect(parseSearchFilter('completed')).toBe('completed');
    expect(parseSearchFilter('new')).toBe('new');
    expect(parseSearchFilter('tamil')).toBe('tamil');
    expect(parseSearchFilter('klingon')).toBe('all');
    expect(parseSearchFilter(undefined)).toBe('all');
  });

  it('keys queries by normalised text and filter', () => {
    expect(searchQueryKey('  Revenge ', 'all')).toEqual(searchQueryKey('revenge', 'all'));
    expect(searchQueryKey('revenge', 'all')).not.toEqual(searchQueryKey('revenge', 'new'));
  });
});
