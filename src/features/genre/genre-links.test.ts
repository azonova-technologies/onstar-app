import { generateStaticParams as collectionStaticParams } from '@/app/collection/[id]';
import { generateStaticParams as genreStaticParams } from '@/app/genre/[id]';
import { collectionHref, genreHref } from '@/constants/routes';
import { GENRES } from '@/constants/taste-picker';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { isCollectionId, isGenreId } from '@/features/genre/genre-catalogue';
import { buildFixedRails, selectGenreRails } from '@/features/home/home-feed';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

/**
 * Every link into the 2.5 layout points at a page that is exported to static web and that the
 * screen knows, so a tap, a direct load and a refresh all land on the right page (decision M).
 */
describe('links into the Genre / See all pages', () => {
  const exportedGenres = genreStaticParams().map((params) => params.id);
  const exportedCollections = collectionStaticParams().map((params) => params.id);

  it('exports all 8 genres and the 3 See all rails', () => {
    expect(exportedGenres).toEqual(GENRES.map((genre) => genre.id));
    expect(exportedCollections).toEqual(['continue-watching', 'trending', 'new-releases']);
    expect(exportedGenres.every(isGenreId)).toBe(true);
    expect(exportedCollections.every(isCollectionId)).toBe(true);
  });

  it('builds /genre/[id] and /collection/[id] links', () => {
    expect(genreHref('romance')).toEqual({ pathname: '/genre/[id]', params: { id: 'romance' } });
    expect(collectionHref('trending')).toEqual({ pathname: '/collection/[id]', params: { id: 'trending' } });
  });

  it('points every Home See all at an exported page', () => {
    const fixed = buildFixedRails(MOCK_HOME_FEED);
    const genres = selectGenreRails({
      catalogue: MOCK_HOME_FEED.catalogue,
      pickedGenres: [],
      languages: [],
      filter: 'all',
    });
    expect(fixed.map((rail) => rail.seeAllHref)).toEqual(exportedCollections.map(collectionHref));
    expect(genres.map((rail) => rail.seeAllHref)).toEqual(exportedGenres.map(genreHref));
  });
});
