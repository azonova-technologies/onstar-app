import { useLocalSearchParams, useRouter } from 'expo-router';

import { PagePanel } from '@/components/PagePanel';
import { GENRE_COPY, GENRE_PARAMS } from '@/constants/genre';
import { ROUTES } from '@/constants/routes';
import { isGenreId, parseGenreSort, sortParam } from '@/features/genre/genre-catalogue';
import { GenreSortChips } from '@/features/genre/GenreSortChips';
import { GridNotFound } from '@/features/genre/GridNotFound';
import { SeriesGridScreen } from '@/features/genre/SeriesGridScreen';
import { genreGridResults, useGenreSeries } from '@/features/genre/use-genre-series';
import { useGridNavigation } from '@/features/genre/use-grid-navigation';
import { genreLabel } from '@/features/home/home-feed';
import { useCloseOverlay } from '@/hooks/use-close-overlay';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import type { GenreSort } from '@/types/genre';

type GenreParams = { id?: string; sort?: string };

/** Wireframe 2.5 Genre page: `/genre/romance?sort=newest`. The sort lives in the URL so Back and refresh keep it. */
export function GenreScreen() {
  const router = useRouter();
  const nav = useGridNavigation();
  const params = useLocalSearchParams<GenreParams>();
  const genreId = typeof params.id === 'string' ? params.id : '';
  const sort = parseGenreSort(params.sort);
  const query = useGenreSeries(genreId, sort);
  const close = useCloseOverlay();
  const { isWide } = useLayoutMetrics();

  if (!isGenreId(genreId)) {
    return (
      <GridNotFound
        title={GENRE_COPY.genreNotFound}
        activeNav="browse"
        onBack={nav.back}
        onSearch={nav.openSearch}
        onHome={nav.goHome}
      />
    );
  }

  // The page carries the API's name for the genre; until it arrives, use the local list.
  const title = query.data?.pages[0]?.genre.label ?? genreLabel(genreId);
  // Updates the URL in place: no new Back step for a sort change (decision F).
  const selectSort = (next: GenreSort) => router.setParams({ [GENRE_PARAMS.sort]: sortParam(next) });
  const backToPopular = { label: GENRE_COPY.showPopular, onPress: () => selectSort('popular') };

  const browseAll = { label: GENRE_COPY.browseAll, onPress: () => router.push(ROUTES.categories) };
  // Empty states always offer the next step (DESIGN.md).
  const empty =
    sort === 'popular'
      ? { message: GENRE_COPY.emptyGenre(title), action: browseAll }
      : {
          message: sort === 'completed' ? GENRE_COPY.emptyCompleted(title) : GENRE_COPY.emptyGenre(title),
          action: backToPopular,
        };

  // Desktop: a panel the size of Categories', under the top bar; the grid lays out inside it.
  return (
    <PagePanel title={title} onClose={close} size="categories" activeNav="browse">
      <SeriesGridScreen
        title={title}
        activeNav="browse"
        results={genreGridResults(query)}
        empty={empty}
        controls={<GenreSortChips selected={sort} onSelect={selectSort} />}
        inPanel={isWide}
        panelBack
        onOpenSeries={nav.openSeries}
        onBack={nav.back}
        onSearch={nav.openSearch}
        onHome={nav.goHome}
      />
    </PagePanel>
  );
}
