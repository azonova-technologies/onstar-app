import { useLocalSearchParams } from 'expo-router';

import { PagePanel } from '@/components/PagePanel';
import { GENRE_COPY } from '@/constants/genre';
import { HOME_RAIL_IDS, HOME_RAIL_TITLES } from '@/constants/home';
import { isCollectionId } from '@/features/genre/genre-catalogue';
import { GridNotFound } from '@/features/genre/GridNotFound';
import { SeriesGridScreen } from '@/features/genre/SeriesGridScreen';
import { collectionGridResults, useCollection } from '@/features/genre/use-genre-series';
import { useGridNavigation } from '@/features/genre/use-grid-navigation';
import { useCloseOverlay } from '@/hooks/use-close-overlay';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';

/**
 * "See all" for Home's fixed rails (`/collection/trending`) in the 2.5 layout (decision A).
 * Keeps the rail's own order and cards (ranks, progress), so it has no sort chips.
 */
export function CollectionScreen() {
  const nav = useGridNavigation();
  const params = useLocalSearchParams<{ id?: string }>();
  const collectionId = typeof params.id === 'string' ? params.id : '';
  const query = useCollection(collectionId);
  const close = useCloseOverlay();
  const { isWide } = useLayoutMetrics();

  if (!isCollectionId(collectionId)) {
    return (
      <GridNotFound
        title={GENRE_COPY.collectionNotFound}
        activeNav="home"
        onBack={nav.back}
        onSearch={nav.openSearch}
        onHome={nav.goHome}
      />
    );
  }

  const title = query.data?.pages[0]?.title ?? HOME_RAIL_TITLES[collectionId];
  // Desktop: a panel the size of Categories', under the top bar; the grid lays out inside it.
  return (
    <PagePanel title={title} onClose={close} size="categories" activeNav="home">
      <SeriesGridScreen
        title={title}
        activeNav="home"
        results={collectionGridResults(query)}
        empty={{ message: GENRE_COPY.emptyCollection, action: { label: GENRE_COPY.goHome, onPress: nav.goHome } }}
        inPanel={isWide}
        panelBack
        onOpenSeries={collectionId === HOME_RAIL_IDS.continueWatching ? nav.resumeSeries : nav.openSeries}
        onBack={nav.back}
        onSearch={nav.openSearch}
        onHome={nav.goHome}
      />
    </PagePanel>
  );
}
