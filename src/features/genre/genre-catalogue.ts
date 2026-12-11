import {
  COLLECTION_QUERY_KEY,
  GENRE_COPY,
  GENRE_PAGE_SIZE,
  GENRE_QUERY_KEY,
} from '@/constants/genre';
import { CATEGORIES_COPY } from '@/constants/categories';
import { HOME_COPY, HOME_RAIL_IDS, HOME_RAIL_TITLES } from '@/constants/home';
import { loadCatalogue } from '@/features/catalogue/catalogue';
import { buildFixedRails, fetchHomeFeed, genreLabel } from '@/features/home/home-feed';
import { pageOf } from '@/lib/paging';
import type {
  CollectionId,
  CollectionPage,
  CollectionRequest,
  GenrePage,
  GenreRequest,
  GenreSort,
  GenreSortChip,
} from '@/types/genre';
import type { HomeFeed, Series, SeriesCardModel } from '@/types/home';
import type { GenreId } from '@/types/taste-picker';

/**
 * Single data entry point for the Genre page (2.5). Today it pages the sample catalogue;
 * later the body becomes the API / Supabase call and nothing else changes.
 */
export async function fetchGenreSeries({ genreId, sort, cursor }: GenreRequest): Promise<GenrePage> {
  const { catalogue } = await loadCatalogue();
  return genrePageFrom(catalogue, { genreId, sort, cursor });
}

/** Single data entry point for a Home rail's "See all" page (decision A). */
export async function fetchCollection({ collectionId, cursor }: CollectionRequest): Promise<CollectionPage> {
  // Through Home's fetch, so Continue watching includes saved progress (3.2 §1.4).
  return collectionPageFrom(await fetchHomeFeed(), { collectionId, cursor });
}

/** Pure body of `fetchGenreSeries`, so tests can page a large generated catalogue. */
export function genrePageFrom(catalogue: readonly Series[], { genreId, sort, cursor }: GenreRequest): GenrePage {
  if (!isGenreId(genreId)) throw new Error(`Unknown genre: ${String(genreId)}`);
  const series = selectGenreSeries(catalogue, genreId, sort);
  return { ...pageOf(series, cursor, GENRE_PAGE_SIZE), genre: { id: genreId, label: genreLabel(genreId) } };
}

/** Every live series, most liked first, for Categories' "All series" grid. */
export async function fetchAllSeries(cursor: string | null): Promise<CollectionPage> {
  const { catalogue } = await loadCatalogue();
  return allSeriesPageFrom(catalogue, cursor);
}

/** Pure body of `fetchAllSeries`. */
export function allSeriesPageFrom(catalogue: readonly Series[], cursor: string | null): CollectionPage {
  const cards = [...catalogue].sort(byPopular).map(genreCard);
  return { ...pageOf(cards, cursor, GENRE_PAGE_SIZE), title: CATEGORIES_COPY.allSeries };
}

export const ALL_SERIES_QUERY_KEY = [GENRE_QUERY_KEY, { genreId: 'all' }] as const;

/** Pure body of `fetchCollection`: the rail's own cards and order, as Home shows them. */
export function collectionPageFrom(feed: HomeFeed, { collectionId, cursor }: CollectionRequest): CollectionPage {
  if (!isCollectionId(collectionId)) throw new Error(`Unknown collection: ${String(collectionId)}`);
  const rail = buildFixedRails(feed).find((candidate) => candidate.id === collectionId);
  const cards = rail?.cards ?? [];
  return { ...pageOf(cards, cursor, GENRE_PAGE_SIZE), title: HOME_RAIL_TITLES[collectionId] };
}

const COLLECTION_IDS: readonly string[] = Object.values(HOME_RAIL_IDS);

export function isGenreId(id: unknown): id is GenreId {
  return typeof id === 'string' && id.length > 0;
}

export function isCollectionId(id: unknown): id is CollectionId {
  return typeof id === 'string' && COLLECTION_IDS.includes(id);
}

const byPopular = (a: Series, b: Series) => b.likeCount - a.likeCount || a.title.localeCompare(b.title);

/** ISO dates sort as text; ties go to the most liked, then A–Z. */
const byNewest = (a: Series, b: Series) => b.publishedAt.localeCompare(a.publishedAt) || byPopular(a, b);

/**
 * Series of one genre, in the chosen order (decisions B and C).
 * - Membership is the primary genre only, like Home's genre rails; tags don't count.
 * - Popular: most liked, then A–Z. Newest: latest `publishedAt` first. Completed: completed only, Popular order.
 */
export function selectGenreSeries(catalogue: readonly Series[], genreId: GenreId, sort: GenreSort): Series[] {
  const inGenre = catalogue.filter(
    (series) => series.genre === genreId && (sort !== 'completed' || series.status === 'completed'),
  );
  return inGenre.sort(sort === 'newest' ? byNewest : byPopular);
}

/** Grid card for a genre page: "60 eps" drawn, "60 episodes" spoken (decision I). */
export function genreCard(series: Series): SeriesCardModel {
  return {
    series,
    subtitle: HOME_COPY.episodeCount(series.releasedEpisodeCount),
    accessibleSubtitle: GENRE_COPY.episodesLong(series.releasedEpisodeCount),
  };
}

/** Wireframe 2.5 order: Popular · Newest · Completed. */
export const GENRE_SORT_CHIPS: readonly GenreSortChip[] = [
  { id: 'popular', label: GENRE_COPY.sortPopular },
  { id: 'newest', label: GENRE_COPY.sortNewest },
  { id: 'completed', label: GENRE_COPY.sortCompleted },
];

/** URL `sort` param → a sort. Missing or unknown values mean Popular (decision F). */
export function parseGenreSort(raw: string | string[] | undefined): GenreSort {
  return raw === 'newest' || raw === 'completed' ? raw : 'popular';
}

/** URL param value for a sort: Popular removes the param. */
export function sortParam(sort: GenreSort): string | undefined {
  return sort === 'popular' ? undefined : sort;
}

/** One key per genre + sort, so a slow older answer can't fill a newer sort (decision E). */
export function genreQueryKey(genreId: string, sort: GenreSort) {
  return [GENRE_QUERY_KEY, { genreId, sort }] as const;
}

export function collectionQueryKey(collectionId: string) {
  return [COLLECTION_QUERY_KEY, { id: collectionId }] as const;
}

