import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ComingSoonToast } from '@/components/ComingSoonToast';
import { PLAYER_COLORS, PLAYER_COPY, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { useScreenVisible } from '@/features/for-you/use-screen-visible';
import { GridNotFound } from '@/features/genre/GridNotFound';
import { SeriesPlayer } from '@/features/player/SeriesPlayer';
import { LockedEpisodeCard } from '@/features/series/LockedEpisodeCard';
import { currentEpisodeOf, isKnownSeriesId, parseEpisodeParam } from '@/features/series/series-detail';
import { SeriesLoadError, SeriesLoadingShell } from '@/features/series/SeriesScreen';
import { useSeriesDetail } from '@/features/series/use-series-detail';
import { useSeriesNavigation } from '@/features/series/use-series-navigation';
import { StageBackButton } from '@/features/player/StageBackButton';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useToast } from '@/hooks/use-toast';
import { episodeVideoUrl } from '@/lib/video-source';

type PlayerParams = { id?: string; ep?: string };

/**
 * Minimal phone Player (3.1-J): `/player/[id]?ep=12`, full screen with Back, play / pause and
 * progress. Swipe, side actions, Up next and saving progress come with 3.2.
 */
export function PlayerScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<PlayerParams>();
  const seriesId = typeof params.id === 'string' ? params.id : '';
  const query = useSeriesDetail(seriesId);
  const nav = useSeriesNavigation();
  const toast = useToast();
  const isVisible = useScreenVisible();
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
  if (query.isError) {
    return <SeriesLoadError isWide={isWide} contentWidth={contentWidth} onBack={nav.back} onRetry={() => query.refetch()} />;
  }
  if (!query.data) return <SeriesLoadingShell />;

  const detail = query.data;
  const { series } = detail;
  const episode = parseEpisodeParam(params.ep, detail.episodes.length) ?? currentEpisodeOf(detail);
  const isLocked = detail.episodes[episode - 1]?.isLocked ?? false;
  const title = PLAYER_COPY.title(series.title, episode);

  return (
    <View testID="player-screen" style={styles.screen}>
      <StatusBar style="light" />
      {isLocked ? (
        <View style={[styles.locked, { paddingHorizontal: Spacing.three }]}>
          <LockedEpisodeCard episode={episode} onComingSoon={() => toast.show(SERIES_COPY.subscriptionSoon)} />
        </View>
      ) : (
        <SeriesPlayer
          testID="player-video"
          variant="minimal"
          source={episodeVideoUrl(series.id, episode)}
          autoPlay
          suspended={!isVisible}
          label={PLAYER_COPY.region(series.title, episode)}
        />
      )}
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.one }]}>
        <StageBackButton label={SERIES_COPY.back} onPress={nav.back} />
        <Text role="heading" aria-level={1} numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      </View>
      <ComingSoonToast toast={toast} bottomInset={insets.bottom + SERIES_LAYOUT.controlBarHeight} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PLAYER_COLORS.stage,
  },
  locked: {
    flex: 1,
    justifyContent: 'center',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.one,
    paddingBottom: Spacing.two,
    backgroundColor: PLAYER_COLORS.bar,
  },
  title: {
    flex: 1,
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize + 1,
    fontWeight: '700',
  },
});
