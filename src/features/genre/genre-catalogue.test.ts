import { GENRE_PAGE_SIZE } from '@/constants/genre';
import { HOME_RAIL_IDS } from '@/constants/home';
import { GENRES } from '@/constants/taste-picker';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import {
  allSeriesPageFrom,
  collectionPageFrom,
  collectionQueryKey,
  fetchCollection,
  fetchGenreSeries,
  GENRE_SORT_CHIPS,
  genreCard,
  genrePageFrom,
  genreQueryKey,
  isCollectionId,
  isGenreId,
  parseGenreSort,
  selectGenreSeries,
  sortParam,
} from '@/features/genre/genre-catalogue';
import { makeCatalogue, makeSeries } from '@/test-utils/series';

const ids = (list: readonly { id: string }[]) => list.map((item) => item.id);

describe('selectGenreSeries', () => {
  it('keeps only the primary genre; tags do not count (decision B)', () => {
    const catalogue = [
      makeSeries({ id: 'a', genre: 'romance' }),
      makeSeries({ id: 'b', genre: 'fantasy', tags: ['romance'] }),
      makeSeries({ id: 'c', genre: 'romance' }),
    ];
    expect(ids(selectGenreSeries(catalogue, 'romance', 'popular')).sort()).toEqual(['a', 'c']);
  });

  it('sorts Popular by likes, then A–Z', () => {
    const catalogue = [
      makeSeries({ id: 'low', title: 'Zeta', likeCount: 5 }),
      makeSeries({ id: 'tie-b', title: 'Beta', likeCount: 10 }),
      makeSeries({ id: 'tie-a', title: 'Alpha', likeCount: 10 }),
    ];
    expect(ids(selectGenreSeries(catalogue, 'romance', 'popular'))).toEqual(['tie-a', 'tie-b', 'low']);
  });

  it('sorts Newest by date, then likes, then A–Z', () => {
    const catalogue = [
      makeSeries({ id: 'old', publishedAt: '2026-01-05', likeCount: 999 }),
      makeSeries({ id: 'new-liked', publishedAt: '2026-10-01', likeCount: 50 }),
      makeSeries({ id: 'new-b', title: 'Beta', publishedAt: '2026-10-01', likeCount: 10 }),
      makeSeries({ id: 'new-a', title: 'Alpha', publishedAt: '2026-10-01', likeCount: 10 }),
      makeSeries({ id: 'newest', publishedAt: '2026-10-20' }),
    ];
    expect(ids(selectGenreSeries(catalogue, 'romance', 'newest'))).toEqual([
      'newest',
      'new-liked',
      'new-a',
      'new-b',
      'old',
    ]);
  });

  it('keeps only completed series for Completed, in Popular order', () => {
    const catalogue = [
      makeSeries({ id: 'ongoing', status: 'ongoing', likeCount: 100 }),
      makeSeries({ id: 'done-low', status: 'completed', likeCount: 1 }),
      makeSeries({ id: 'done-high', status: 'completed', likeCount: 50 }),
    ];
    expect(ids(selectGenreSeries(catalogue, 'romance', 'completed'))).toEqual(['done-high', 'done-low']);
  });

  it('does not reorder the catalogue it was given', () => {
    const catalogue = [makeSeries({ id: 'a', likeCount: 1 }), makeSeries({ id: 'b', likeCount: 2 })];
    selectGenreSeries(catalogue, 'romance', 'popular');
    expect(ids(catalogue)).toEqual(['a', 'b']);
  });
});

describe('genrePageFrom (paging over a 70-series genre)', () => {
  const catalogue = makeCatalogue(70, { genre: 'romance' });

  it('pages 30 at a time with cursors and a total', () => {
    const first = genrePageFrom(catalogue, { genreId: 'romance', sort: 'popular', cursor: null });
    expect(first.items).toHaveLength(GENRE_PAGE_SIZE);
    expect(first.total).toBe(70);
    expect(first.nextCursor).toBe('30');
    expect(first.genre).toEqual({ id: 'romance', label: 'Romance' });

    const second = genrePageFrom(catalogue, { genreId: 'romance', sort: 'popular', cursor: first.nextCursor });
    const third = genrePageFrom(catalogue, { genreId: 'romance', sort: 'popular', cursor: second.nextCursor });
    expect(third.items).toHaveLength(10);
    expect(third.nextCursor).toBeNull();

    // Every series exactly once, in Popular order across pages.
    const all = [...first.items, ...second.items, ...third.items];
    expect(new Set(ids(all)).size).toBe(70);
    expect(ids(all)).toEqual(ids(selectGenreSeries(catalogue, 'romance', 'popular')));
  });

  it('starts from the top for a bad cursor', () => {
    const page = genrePageFrom(catalogue, { genreId: 'romance', sort: 'popular', cursor: 'nope' });
    expect(page.items[0]).toEqual(selectGenreSeries(catalogue, 'romance', 'popular')[0]);
  });

  it('counts only completed series for Completed', () => {
    const page = genrePageFrom(catalogue, { genreId: 'romance', sort: 'completed', cursor: null });
    expect(page.total).toBe(catalogue.filter((series) => series.status === 'completed').length);
    expect(page.items.every((series) => series.status === 'completed')).toBe(true);
  });

  it('is empty, not an error, for a genre with no series', () => {
    const page = genrePageFrom(catalogue, { genreId: 'comedy', sort: 'popular', cursor: null });
    expect(page).toMatchObject({ items: [], total: 0, nextCursor: null });
  });

  it('throws for an unknown genre', () => {
    expect(() =>
      genrePageFrom(catalogue, { genreId: '', sort: 'popular', cursor: null }),
    ).toThrow('Unknown genre');
  });
});

describe('fetchGenreSeries (sample data)', () => {
  it('serves every genre with at least one series and one completed series', async () => {
    for (const genre of GENRES) {
      const popular = await fetchGenreSeries({ genreId: genre.id, sort: 'popular', cursor: null });
      const completed = await fetchGenreSeries({ genreId: genre.id, sort: 'completed', cursor: null });
      expect(popular.total).toBeGreaterThan(0);
      expect(completed.total).toBeGreaterThan(0);
      expect(popular.genre.label).toBe(genre.label);
    }
  });

  it('orders sample Romance by likes', async () => {
    const page = await fetchGenreSeries({ genreId: 'romance', sort: 'popular', cursor: null });
    expect(ids(page.items)).toEqual(['ceo-secret-bride', 'monsoon-hearts']);
  });

  it('orders sample Romance newest first', async () => {
    const page = await fetchGenreSeries({ genreId: 'romance', sort: 'newest', cursor: null });
    expect(ids(page.items)).toEqual(['monsoon-hearts', 'ceo-secret-bride']);
  });
});

describe('collections (See all)', () => {
  it('keeps each rail’s cards and order', async () => {
    const trending = await fetchCollection({ collectionId: 'trending', cursor: null });
    expect(trending.title).toBe('Trending now');
    expect(ids(trending.items.map((card) => card.series))).toEqual(ids(MOCK_HOME_FEED.trending));
    expect(trending.items.map((card) => card.rank)).toEqual(MOCK_HOME_FEED.trending.map((_, index) => index + 1));

    const watching = await fetchCollection({ collectionId: 'continue-watching', cursor: null });
    expect(watching.items[0].progress).toBeGreaterThan(0);
    expect(watching.items[0].subtitle).toMatch(/^EP \d+ \/ \d+$/);
  });

  it('pages a long rail 30 at a time', () => {
    const catalogue = makeCatalogue(45);
    const feed = { ...MOCK_HOME_FEED, newReleases: catalogue };
    const first = collectionPageFrom(feed, { collectionId: 'new-releases', cursor: null });
    const second = collectionPageFrom(feed, { collectionId: 'new-releases', cursor: first.nextCursor });
    expect([first.items.length, second.items.length, first.total, second.nextCursor]).toEqual([30, 15, 45, null]);
  });

  it('is empty for an empty rail and throws for an unknown one', () => {
    const feed = { ...MOCK_HOME_FEED, continueWatching: [] };
    expect(collectionPageFrom(feed, { collectionId: 'continue-watching', cursor: null }).total).toBe(0);
    expect(() => collectionPageFrom(feed, { collectionId: 'nope' as never, cursor: null })).toThrow(
      'Unknown collection',
    );
  });
});

describe('ids, cards, chips and URL', () => {
  it('accepts any genre slug, and knows the and the 3 rails', () => {
    expect(GENRES.every((genre) => isGenreId(genre.id))).toBe(true);
    expect([isGenreId(''), isGenreId(undefined), isGenreId('sci-fi')]).toEqual([false, false, true]);
    expect(Object.values(HOME_RAIL_IDS).every(isCollectionId)).toBe(true);
    expect(isCollectionId('romance')).toBe(false);
  });

  it('draws "60 eps" and speaks "60 episodes" (decision I)', () => {
    const card = genreCard(makeSeries({ episodeCount: 60 }));
    expect([card.subtitle, card.accessibleSubtitle]).toEqual(['60 eps', '60 episodes']);
  });

  it('lists the chips in wireframe order', () => {
    expect(GENRE_SORT_CHIPS.map((chip) => chip.label)).toEqual(['Popular', 'Newest', 'Completed']);
  });

  it('parses the sort param, falling back to Popular', () => {
    expect(parseGenreSort('newest')).toBe('newest');
    expect(parseGenreSort('completed')).toBe('completed');
    for (const raw of [undefined, '', 'popular', 'NEWEST', 'oldest', ['newest']]) {
      expect(parseGenreSort(raw)).toBe('popular');
    }
  });

  it('removes the param for Popular', () => {
    expect([sortParam('popular'), sortParam('newest'), sortParam('completed')]).toEqual([
      undefined,
      'newest',
      'completed',
    ]);
  });

  it('keys queries by genre + sort, and by rail', () => {
    expect(genreQueryKey('romance', 'newest')).toEqual(['genre', { genreId: 'romance', sort: 'newest' }]);
    expect(genreQueryKey('romance', 'popular')).not.toEqual(genreQueryKey('romance', 'newest'));
    expect(collectionQueryKey('trending')).toEqual(['collection', { id: 'trending' }]);
  });
});

describe('allSeriesPageFrom (Categories: every series)', () => {
  it('lists every genre, most liked first, 30 a page', () => {
    const catalogue = [
      makeSeries({ id: 'a', genre: 'romance', likeCount: 5 }),
      makeSeries({ id: 'b', genre: 'thriller', likeCount: 50 }),
      makeSeries({ id: 'c', genre: 'comedy', likeCount: 20 }),
    ];
    const page = allSeriesPageFrom(catalogue, null);
    expect(page.items.map((card) => card.series.id)).toEqual(['b', 'c', 'a']);
    expect(page.total).toBe(3);
    expect(page.nextCursor).toBeNull();

    const big = makeCatalogue(GENRE_PAGE_SIZE + 5);
    const first = allSeriesPageFrom(big, null);
    expect(first.items).toHaveLength(GENRE_PAGE_SIZE);
    expect(allSeriesPageFrom(big, first.nextCursor).items).toHaveLength(5);
  });
});
