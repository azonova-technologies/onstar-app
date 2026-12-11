import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { OverlayPanel } from '@/components/OverlayPanel';
import { CATEGORIES_COPY, CATEGORIES_LAYOUT, CATEGORIES_PARAMS } from '@/constants/categories';
import { GENRE_COPY } from '@/constants/genre';
import { SEARCH_LAYOUT } from '@/constants/search';
import { GENRES } from '@/constants/taste-picker';
import { Colors } from '@/constants/theme';
import { SeriesGridScreen } from '@/features/genre/SeriesGridScreen';
import { allSeriesGridResults, genreGridResults, useAllSeries, useGenreSeries } from '@/features/genre/use-genre-series';
import { useGridNavigation } from '@/features/genre/use-grid-navigation';
import { genreLabel } from '@/features/home/home-feed';
import { ALL_GENRES, BrowseGenresGrid } from '@/features/search/BrowseGenresGrid';
import { useCloseOverlay } from '@/hooks/use-close-overlay';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';

/** Genre tiles in one row where they fit (smaller tiles, so the series start higher), else wrapping. */
export function genreColumnsFor(innerWidth: number): number {
  const gap = SEARCH_LAYOUT.genreGap;
  const fit = Math.floor((innerWidth + gap) / (CATEGORIES_LAYOUT.minGenreTileWidth + gap));
  // + 1: the "All" tile.
  return Math.min(GENRES.length + 1, Math.max(CATEGORIES_LAYOUT.minGenreColumns, fit));
}

type CategoriesParams = { genre?: string };

/**
 * Desktop top bar's Categories (separate from Search, which keeps recent and trending searches):
 * Browse genres on top as a filter, then the series below: every series, or the chosen genre's.
 * The choice lives in the URL (`/categories?genre=romance`) so Back and refresh keep it.
 * Opens as a panel over Home.
 */
export function CategoriesScreen() {
  const router = useRouter();
  const nav = useGridNavigation();
  const close = useCloseOverlay();
  const params = useLocalSearchParams<CategoriesParams>();
  const genre = typeof params.genre === 'string' && GENRES.some((option) => option.id === params.genre) ? params.genre : null;
  // Both queries stay mounted (hooks can't be conditional); the genre one is idle while All is chosen.
  const all = allSeriesGridResults(useAllSeries());
  const inGenre = genreGridResults(useGenreSeries(genre ?? '', 'popular'));
  const results = genre ? inGenre : all;
  const title = genre ? genreLabel(genre) : CATEGORIES_COPY.allSeries;
  const { isWide } = useLayoutMetrics();
  const insets = useSafeAreaInsets();
  // In place, without a new Back step for each tap (like the Genre page's sort).
  const choose = (id: string) => router.setParams({ [CATEGORIES_PARAMS.genre]: id === ALL_GENRES ? undefined : id });

  const empty = genre
    ? { message: GENRE_COPY.emptyGenre(title), action: { label: CATEGORIES_COPY.showAll, onPress: () => choose(ALL_GENRES) } }
    : { message: CATEGORIES_COPY.emptyCatalogue, action: { label: CATEGORIES_COPY.goHome, onPress: nav.goHome } };

  const grid = (
    <SeriesGridScreen
      title={title}
      activeNav="browse"
      results={results}
      empty={empty}
      lead={(innerWidth) => (
        <BrowseGenresGrid
          width={innerWidth}
          // Phones: Search's 2-column grid, so labels fit; desktop: one row when it fits.
          columns={isWide ? genreColumnsFor(innerWidth) : SEARCH_LAYOUT.genreColumnsMobile}
          selected={genre ?? ALL_GENRES}
          onOpenGenre={choose}
        />
      )}
      inPanel={isWide}
      onOpenSeries={nav.openSeries}
      onBack={nav.back}
      onSearch={nav.openSearch}
      onHome={nav.goHome}
    />
  );
  if (!isWide) return grid;
  // Desktop: a panel over Home under the top bar, like For You and My List. The grid lays out inside it.
  return (
    <View style={styles.frame}>
      <AppTopNav active="browse" topInset={insets.top} />
      <OverlayPanel title={CATEGORIES_COPY.title} onClose={close} size="categories" anchor="browse">
        {grid}
      </OverlayPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: Colors.dark.background },
});
