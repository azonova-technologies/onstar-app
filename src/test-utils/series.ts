import { GENRES } from '@/constants/taste-picker';
import type { Series } from '@/types/home';
import type { GenreId } from '@/types/taste-picker';

/** Test-only `Series` with sensible defaults. Not imported by app code. */
export function makeSeries(overrides: Partial<Series> = {}): Series {
  return {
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
  };
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * A catalogue larger than a page (the sample one has 16), so paging and "load more" are tested.
 * Series `i` is in genre `i % 8` (or all in `genre`); every third is ongoing; likes and dates
 * differ for every series (up to 84).
 */
export function makeCatalogue(count: number, { genre }: { genre?: GenreId } = {}): Series[] {
  return Array.from({ length: count }, (_, index) => {
    const number = index + 1;
    return makeSeries({
      id: `series-${pad(number)}`,
      title: `Series ${pad(number)}`,
      genre: genre ?? GENRES[index % GENRES.length].id,
      status: index % 3 === 2 ? 'ongoing' : 'completed',
      likeCount: (index * 7919) % 1000,
      publishedAt: `2026-${pad((index % 12) + 1)}-${pad((index % 28) + 1)}`,
    });
  });
}
