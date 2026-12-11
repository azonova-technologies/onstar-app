import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { OverlayPanel } from '@/components/OverlayPanel';
import { CATEGORIES_COPY, CATEGORIES_LAYOUT } from '@/constants/categories';
import { genreHref } from '@/constants/routes';
import { SEARCH_LAYOUT } from '@/constants/search';
import { GENRES } from '@/constants/taste-picker';
import { Colors } from '@/constants/theme';
import { SeriesGridScreen } from '@/features/genre/SeriesGridScreen';
import { allSeriesGridResults, useAllSeries } from '@/features/genre/use-genre-series';
import { useGridNavigation } from '@/features/genre/use-grid-navigation';
import { BrowseGenresGrid } from '@/features/search/BrowseGenresGrid';
import { useCloseOverlay } from '@/hooks/use-close-overlay';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';

/** Genre tiles in one row where they fit (smaller tiles, so the series start higher), else wrapping. */
export function genreColumnsFor(innerWidth: number): number {
  const gap = SEARCH_LAYOUT.genreGap;
  const fit = Math.floor((innerWidth + gap) / (CATEGORIES_LAYOUT.minGenreTileWidth + gap));
  return Math.min(GENRES.length, Math.max(CATEGORIES_LAYOUT.minGenreColumns, fit));
}

/**
 * Desktop top bar's Categories (separate from Search, which keeps recent and trending searches):
 * Browse genres on top, then every series in the catalogue. Opens as a panel over Home.
 */
export function CategoriesScreen() {
  const router = useRouter();
  const nav = useGridNavigation();
  const close = useCloseOverlay();
  const results = allSeriesGridResults(useAllSeries());
  const { isWide } = useLayoutMetrics();
  const insets = useSafeAreaInsets();

  const grid = (
    <SeriesGridScreen
      title={CATEGORIES_COPY.allSeries}
      activeNav="browse"
      results={results}
      empty={{ message: CATEGORIES_COPY.emptyCatalogue, action: { label: CATEGORIES_COPY.goHome, onPress: nav.goHome } }}
      lead={(innerWidth) => (
        <BrowseGenresGrid width={innerWidth} columns={genreColumnsFor(innerWidth)} onOpenGenre={(id) => router.push(genreHref(id))} />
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
      <OverlayPanel title={CATEGORIES_COPY.title} onClose={close} size="categories">
        {grid}
      </OverlayPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: Colors.dark.background },
});
