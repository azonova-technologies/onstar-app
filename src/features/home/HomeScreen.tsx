import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HOME_COPY, HOME_LAYOUT, HOME_RAIL_IDS } from '@/constants/home';
import { genreHref, resumeHref, ROUTES, seriesHref } from '@/constants/routes';
import { Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { BrowseByGenre } from '@/features/home/BrowseByGenre';
import { GenreFilterPills } from '@/features/home/GenreFilterPills';
import { HeroCarousel } from '@/features/home/HeroCarousel';
import { buildFixedRails } from '@/features/home/home-feed';
import { HomeFooter } from '@/features/home/HomeFooter';
import { HomeHeader } from '@/features/home/HomeHeader';
import { SeriesRail } from '@/features/home/SeriesRail';
import { useGenreRails } from '@/features/home/use-genre-rails';
import { useHomeFeed } from '@/features/home/use-home-feed';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';
import type { GenreFilter, HomeRail, Series } from '@/types/home';
import type { GenreId } from '@/types/taste-picker';

const NO_SERIES: readonly Series[] = [];

/** Wireframe 2.1 Home (phone) and the desktop Home (wireframe pages 6–7). */
export function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { isWide, contentWidth } = useLayoutMetrics();
  const feed = useHomeFeed();
  const [filter, setFilter] = useState<GenreFilter>('all');
  const genreRails = useGenreRails(feed.data?.catalogue ?? NO_SERIES, filter);

  const openSeries = (seriesId: string) => router.push(seriesHref(seriesId));
  // Continue watching resumes exactly where the viewer stopped (3.2 Q8).
  const resumeSeries = (seriesId: string) => router.push(resumeHref(seriesId));
  const openGenre = (id: GenreId) => router.push(genreHref(id));
  const openSeeAll = (rail: HomeRail) => router.push(rail.seeAllHref);
  const openSearch = () => router.push(ROUTES.search);

  const renderBody = () => {
    // Width is unknown until the web page hydrates; the feed may still be loading.
    if (contentWidth === null || feed.isPending) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator aria-label={HOME_COPY.loading} color={theme.text} />
        </View>
      );
    }

    if (feed.isError) {
      return (
        <View style={[styles.centered, styles.message]}>
          <Text role="heading" aria-level={2} style={[styles.messageTitle, { color: theme.text }]}>
            {HOME_COPY.errorTitle}
          </Text>
          <Text role="alert" style={[styles.messageBody, { color: theme.textSecondary }]}>
            {HOME_COPY.errorBody}
          </Text>
          <OnboardingButton label={HOME_COPY.retry} variant="secondary" onPress={() => feed.refetch()} />
        </View>
      );
    }

    const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
    const cardsPerRail = isWide ? HOME_LAYOUT.wideCardsPerRail : HOME_LAYOUT.mobileCardsPerRail;
    const innerWidth = contentWidth - gutter * 2;
    const cardWidth = (innerWidth - HOME_LAYOUT.cardGap * (cardsPerRail - 1)) / cardsPerRail;
    const fixedRails = buildFixedRails(feed.data);
    const isEmpty = feed.data.banners.length === 0 && fixedRails.length === 0 && feed.data.catalogue.length === 0;
    const railProps = { cardWidth, gutter, isWide, onOpenSeries: openSeries, onSeeAll: openSeeAll };

    return (
      <ScrollView contentContainerStyle={[styles.scrollContent, isWide ? null : styles.scrollContentNarrow]}>
        <View style={[styles.column, { width: contentWidth }]}>
          {isWide ? (
            // The top bar is shared by every tab, so Home names itself for screen readers here.
            <Text role="heading" aria-level={1} style={styles.visuallyHidden}>
              {HOME_COPY.brand}
            </Text>
          ) : null}

          {isEmpty ? (
            <Text style={[styles.messageBody, styles.message, { color: theme.textSecondary }]}>
              {HOME_COPY.emptyFeed}
            </Text>
          ) : null}

          {feed.data.banners.length > 0 ? (
            <View style={{ paddingHorizontal: gutter }}>
              <HeroCarousel
                banners={feed.data.banners}
                width={innerWidth}
                isWide={isWide}
                onOpenSeries={openSeries}
              />
            </View>
          ) : null}

          {feed.data.catalogue.length > 0 ? (
            <GenreFilterPills selected={filter} onSelect={setFilter} gutter={gutter} />
          ) : null}

          {fixedRails.map((rail) => (
            <SeriesRail
              key={rail.id}
              rail={rail}
              {...railProps}
              onOpenSeries={rail.id === HOME_RAIL_IDS.continueWatching ? resumeSeries : openSeries}
            />
          ))}

          {genreRails.isLoading && filter === 'all' ? (
            <ActivityIndicator aria-label={HOME_COPY.loading} color={theme.text} />
          ) : (
            genreRails.rails.map((rail) => <SeriesRail key={rail.id} rail={rail} {...railProps} />)
          )}

          <BrowseByGenre gutter={gutter} onOpenGenre={openGenre} />
        </View>

        {isWide ? <HomeFooter year={new Date().getFullYear()} /> : null}
      </ScrollView>
    );
  };

  return (
    // On wide screens the top bar (tab layout) already sits under the status bar / notch.
    <SafeAreaView edges={isWide ? [] : ['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      {isWide || contentWidth === null ? null : <HomeHeader onSearch={openSearch} />}
      {renderBody()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    alignItems: 'center',
    gap: HOME_LAYOUT.sectionGap,
  },
  scrollContentNarrow: {
    paddingBottom: Spacing.five,
  },
  column: {
    paddingTop: Spacing.two,
    gap: HOME_LAYOUT.sectionGap,
  },
  message: {
    gap: Spacing.three,
    padding: Spacing.four,
    textAlign: 'center',
  },
  messageTitle: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.railTitleFontSize,
    fontWeight: '800',
  },
  messageBody: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.bodyFontSize,
    textAlign: 'center',
  },
  // Screen-reader-only text: 1 px, clipped, no layout impact.
  visuallyHidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
  },
});
