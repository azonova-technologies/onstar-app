import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { BackButton } from '@/components/BackButton';
import { PageTitle } from '@/components/PageTitle';
import { ComingSoonToast } from '@/components/ComingSoonToast';
import { HOME_LAYOUT } from '@/constants/home';
import { SERIES_COPY, SERIES_LAYOUT, SERIES_PARAMS } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { shareSeries } from '@/features/for-you/share-series';
import { useScreenVisible } from '@/features/for-you/use-screen-visible';
import { GridNotFound } from '@/features/genre/GridNotFound';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { SeriesDesktop } from '@/features/series/SeriesDesktop';
import { currentEpisodeOf, isKnownSeriesId, parseEpisodeParam, SeriesNotFoundError } from '@/features/series/series-detail';
import { SeriesPhone } from '@/features/series/SeriesPhone';
import { useSeriesDetail } from '@/features/series/use-series-detail';
import { useSeriesNavigation } from '@/features/series/use-series-navigation';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';
import { useToast } from '@/hooks/use-toast';
import type { SeriesDetail } from '@/types/series';

type SeriesParams = { id?: string; ep?: string };

/** The desktop now-playing episode: `?ep=` when it's a released, unlocked episode; otherwise where the viewer left off. */
export function desktopEpisode(detail: SeriesDetail, param: unknown): number {
  const requested = parseEpisodeParam(param, detail.episodes.length);
  if (requested !== null && !detail.episodes[requested - 1]?.isLocked) return requested;
  return currentEpisodeOf(detail);
}

/** Wireframe 3.1 (phones) and page 8 (desktop web): `/series/[id]`, desktop `?ep=12`. */
export function SeriesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<SeriesParams>();
  const seriesId = typeof params.id === 'string' ? params.id : '';
  const query = useSeriesDetail(seriesId);
  const nav = useSeriesNavigation();
  const toast = useToast();
  const isVisible = useScreenVisible();
  const [dialogOpen, setDialogOpen] = useState(false);
  const { isWide, contentWidth } = useLayoutMetrics();
  const { width: windowWidth } = useWindowDimensions();

  // A bad `?ep=` (999, abc) plays where the viewer left off; drop it from the URL in place (no new Back step).
  const episodeCount = query.data?.episodes.length ?? null;
  const hasBadEpisodeParam =
    params.ep !== undefined && episodeCount !== null && parseEpisodeParam(params.ep, episodeCount) === null;
  useEffect(() => {
    if (hasBadEpisodeParam) router.setParams({ [SERIES_PARAMS.episode]: undefined });
  }, [hasBadEpisodeParam, router]);

  // Width is unknown until the web page hydrates: the static HTML holds only the shell (3.1-Q).
  if (contentWidth === null) return <SeriesLoadingShell />;

  if (!isKnownSeriesId(seriesId) || query.error instanceof SeriesNotFoundError) {
    return (
      <>
        <PageTitle page={SERIES_COPY.notFound} />
        <GridNotFound
          title={SERIES_COPY.notFound}
          activeNav={null}
          onBack={nav.back}
          onSearch={nav.openSearch}
          onHome={nav.goHome}
        />
      </>
    );
  }

  if (query.isError) {
    return <SeriesLoadError isWide={isWide} contentWidth={contentWidth} onBack={nav.back} onRetry={() => query.refetch()} />;
  }

  if (!query.data) return <SeriesLoadingShell />;
  const detail = query.data;

  const share = async () => {
    const result = await shareSeries(detail.series);
    if (result === 'copied') toast.show(SERIES_COPY.linkCopied);
    if (result === 'failed') toast.show(SERIES_COPY.shareFailed);
  };
  const comingSoon = (message: string = SERIES_COPY.subscriptionSoon) => toast.show(message);

  return (
    <View testID="series-screen" style={[styles.screen, { backgroundColor: theme.background }]}>
      <PageTitle page={detail.series.title} />
      {isWide ? (
        <SeriesDesktop
          detail={detail}
          episode={desktopEpisode(detail, params.ep)}
          contentWidth={windowWidth}
          isVisible={isVisible}
          nav={nav}
          onShare={share}
          onComingSoon={comingSoon}
          toast={toast}
          onDialogChange={setDialogOpen}
        />
      ) : (
        <SeriesPhone
          detail={detail}
          contentWidth={contentWidth}
          isVisible={isVisible}
          nav={nav}
          onShare={share}
          onComingSoon={() => comingSoon()}
        />
      )}
      <ComingSoonToast toast={toast} bottomInset={insets.bottom} announce={!(isWide && dialogOpen)} />
    </View>
  );
}

type SeriesLoadErrorProps = {
  isWide: boolean;
  contentWidth: number;
  onBack: () => void;
  onRetry: () => void;
};

/** 3.1-Q: the series couldn't load (`role="alert"`) + **Try again**. Shared with the Player route. */
export function SeriesLoadError({ isWide, contentWidth, onBack, onRetry }: SeriesLoadErrorProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View testID="series-error" style={[styles.screen, { backgroundColor: theme.background }]}>
      {isWide ? (
        <AppTopNav active={null} topInset={insets.top} />
      ) : (
        <View style={[styles.phoneHeader, { width: contentWidth, paddingTop: insets.top }]}>
          <BackButton label={SERIES_COPY.back} onPress={onBack} />
        </View>
      )}
      <View
        style={[
          styles.message,
          { width: contentWidth, paddingHorizontal: isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter },
        ]}>
        <Text role="heading" aria-level={1} style={[styles.messageTitle, { color: theme.text }]}>
          {SERIES_COPY.errorTitle}
        </Text>
        <Text role="alert" style={[styles.messageBody, { color: theme.textSecondary }]}>
          {SERIES_COPY.errorBody}
        </Text>
        <OnboardingButton label={SERIES_COPY.retry} variant="secondary" onPress={onRetry} />
      </View>
    </View>
  );
}

/** Named spinner; on web the static HTML holds only this (3.1-Q). */
export function SeriesLoadingShell() {
  const theme = useTheme();
  return (
    <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
      <ActivityIndicator aria-label={SERIES_COPY.loading} color={theme.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
  },
  centered: {
    justifyContent: 'center',
  },
  phoneHeader: {
    paddingHorizontal: Spacing.one,
  },
  message: {
    gap: Spacing.three,
    paddingVertical: Spacing.four,
    alignItems: 'flex-start',
  },
  messageTitle: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.sectionTitleFontSize + 2,
    fontWeight: '800',
  },
  messageBody: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
  },
});
