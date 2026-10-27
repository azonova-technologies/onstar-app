import { Redirect, useLocalSearchParams } from 'expo-router';

import { seriesEpisodeHref, seriesHref } from '@/constants/routes';
import { SERIES_COPY } from '@/constants/series';
import { GridNotFound } from '@/features/genre/GridNotFound';
import { openingEpisode } from '@/features/player/phone-player';
import { PhonePlayer } from '@/features/player/PhonePlayer';
import { isKnownSeriesId, parseEpisodeParam } from '@/features/series/series-detail';
import { SeriesLoadError, SeriesLoadingShell } from '@/features/series/SeriesScreen';
import { useSeriesDetail } from '@/features/series/use-series-detail';
import { useSeriesNavigation } from '@/features/series/use-series-navigation';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';

type PlayerParams = { id?: string; ep?: string };

/**
 * `/player/[id]?ep=12` (3.2). Phones get the swipe Player; at desktop width the player lives on
 * the Series page, so this redirects to `/series/[id]?ep=12` (3.2 §1.2).
 */
export function PlayerScreen() {
  const params = useLocalSearchParams<PlayerParams>();
  const seriesId = typeof params.id === 'string' ? params.id : '';
  const query = useSeriesDetail(seriesId);
  const nav = useSeriesNavigation();
  const { isWide, contentWidth } = useLayoutMetrics();

  if (contentWidth === null) return <SeriesLoadingShell />;
  if (!isKnownSeriesId(seriesId)) {
    return (
      <GridNotFound
        title={SERIES_COPY.notFound}
        activeNav={null}
        onBack={nav.back}
        onSearch={nav.openSearch}
        onHome={nav.goHome}
      />
    );
  }
  if (isWide) {
    const requested = parseEpisodeParam(params.ep, Number.MAX_SAFE_INTEGER);
    return <Redirect href={requested === null ? seriesHref(seriesId) : seriesEpisodeHref(seriesId, requested)} />;
  }
  if (query.isError) {
    return <SeriesLoadError isWide={false} contentWidth={contentWidth} onBack={nav.back} onRetry={() => query.refetch()} />;
  }
  if (!query.data) return <SeriesLoadingShell />;

  const detail = query.data;
  if (detail.episodes.length === 0) {
    return (
      <GridNotFound
        title={SERIES_COPY.notFound}
        activeNav={null}
        onBack={nav.back}
        onSearch={nav.openSearch}
        onHome={nav.goHome}
      />
    );
  }

  // The pager owns the episode from here on (its swipes update `?ep=`), so it mounts once per series.
  return <PhonePlayer key={seriesId} detail={detail} initialEpisode={openingEpisode(detail, params.ep)} nav={nav} />;
}
