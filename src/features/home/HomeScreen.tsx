import { useNetworkState } from 'expo-network';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ContentRail } from '@/components/ui/ContentRail';
import { ContinueBar } from '@/components/ui/ContinueBar';
import { GenreChip } from '@/components/ui/Genre';
import { heroCardLayout, type HeroSlide } from '@/components/ui/HeroBanner';
import { PosterCard, type PosterBadge } from '@/components/ui/PosterCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState, OfflineState } from '@/components/ui/StateViews';
import { APP_NAV_LAYOUT } from '@/constants/app-nav';
import { CONTINUE_BAR, HOME_COPY, HOME_LAYOUT, HOME_RAIL_IDS, posterCardWidth, postersPerRow } from '@/constants/home';
import { collectionHref, resumeHref, ROUTES, seriesHref } from '@/constants/routes';
import { Colors, Layout, Spacing } from '@/constants/theme';
import { useScreenVisible } from '@/features/for-you/use-screen-visible';
import { ContinuePreview } from '@/features/home/ContinuePreview';
import { deriveGenres, episodesLongLabel, genreLabel, languageLabel } from '@/features/home/home-feed';
import { HomeFooter } from '@/features/home/HomeFooter';
import { HomeHeader } from '@/features/home/HomeHeader';
import { TheaterStageHero } from '@/features/home/TheaterStageHero';
import { useContinuePreviewSources } from '@/features/home/use-continue-preview-sources';
import { useGenreRails } from '@/features/home/use-genre-rails';
import { useHomeFeed } from '@/features/home/use-home-feed';
import { continueWatchingFraction } from '@/features/progress/watch-progress-rules';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { HOVER_TRANSITION } from '@/hooks/use-mouse-hover';
import { useContinueDismiss } from '@/store/continue-dismiss';
import { useNavChrome } from '@/store/nav-chrome';
import type { GenreFilter, HomeRail, Series } from '@/types/home';
import { Image } from 'expo-image';

const NO_SERIES: readonly Series[] = [];
const GUTTER_PHONE = Spacing.three;

/**
 * Home: hero, Trending, New releases, genre rails, wordmark. The hero is cards below the header on
 * Android / iOS, and full-bleed under a transparent header on web.
 * `backdrop`: drawn still behind a desktop overlay panel (no hero autoplay, no Continue bar).
 */
export function HomeScreen({ backdrop = false }: { backdrop?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isWide, contentWidth } = useLayoutMetrics();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const feed = useHomeFeed();
  const network = useNetworkState();
  // Tabs stay mounted: stop the hero autoplay while another tab shows or the app is in the background.
  const visible = useScreenVisible();
  const offline = network.isConnected === false || network.isInternetReachable === false;
  const [filter, setFilter] = useState<GenreFilter>('all');
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  // Where the rails end (the wordmark block starts), and whether the user has scrolled past them.
  const [railsEnd, setRailsEnd] = useState(0);
  const [pastRails, setPastRails] = useState(false);
  const setNavSolid = useNavChrome((state) => state.setSolid);
  const genreRails = useGenreRails(feed.data?.catalogue ?? NO_SERIES, filter);
  const resumeItem = feed.data?.continueWatching.find((item) => !feed.data?.historyHidden?.[item.series.id]);
  const previewSources = useContinuePreviewSources(resumeItem?.series.id);
  const dismissed = useContinueDismiss((state) => state.dismissed);
  const dismissContinue = useContinueDismiss((state) => state.dismiss);

  const width = windowWidth;
  // Theater: shorter stage so filmstrip sits under the nav; rails pull up over the same photo.
  // Android / iOS draw the hero as cards below the header (the desktop-width stage is the exception).
  const cardHero = Platform.OS !== 'web' && !(isWide && windowWidth >= Layout.breakpoints.desktop);
  const heroHeight = cardHero
    ? heroCardLayout(width).height
    : isWide
      ? Math.round(Math.min(width * 0.48, windowHeight * 0.7))
      : Math.round(Math.min(width * 1.45, windowHeight * 0.74));
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    // Nothing sits behind the header above cards, so it frosts as soon as the page moves.
    const past = event.nativeEvent.contentOffset.y > (cardHero ? Spacing.two : heroHeight - 96);
    setScrolledPastHero(past);
    setNavSolid(past);
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    // The Continue bar gets out of the way once every rail has scrolled by, and returns on the way back up.
    setPastRails(railsEnd > 0 && contentOffset.y + layoutMeasurement.height > railsEnd + CONTINUE_BAR.height + CONTINUE_BAR.offset);
  };
  // The desktop nav starts transparent each time Home opens, and goes solid again on other tabs (it is solid there anyway).
  useEffect(() => () => setNavSolid(false), [setNavSolid]);

  const openSeries = (id: string) => router.push(seriesHref(id));
  const openRail = (rail: HomeRail) => router.push(rail.seeAllHref);

  if (contentWidth === null || feed.isPending) {
    return (
      <View style={styles.root} aria-busy aria-label={HOME_COPY.loading}>
        <View style={{ paddingTop: cardHero && !isWide ? insets.top + HOME_LAYOUT.phoneHeaderHeight : 0 }}>
          <Skeleton height={heroHeight || 420} radius={0} />
        </View>
        <View style={styles.skeletons}>
          <Skeleton width={160} height={22} />
          <View style={styles.skeletonRow}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} width={110} height={165} radius={12} />
            ))}
          </View>
        </View>
      </View>
    );
  }

  if (feed.isError) {
    return (
      <View style={styles.root}>
        {offline ? (
          <OfflineState title={HOME_COPY.offlineTitle} body={HOME_COPY.offlineBody} actionLabel={HOME_COPY.retry} onAction={() => feed.refetch()} />
        ) : (
          <ErrorState title={HOME_COPY.errorTitle} body={HOME_COPY.errorBody} actionLabel={HOME_COPY.retry} onAction={() => feed.refetch()} />
        )}
      </View>
    );
  }

  const data = feed.data;
  const gutter = isWide ? HOME_LAYOUT.wideGutter : GUTTER_PHONE;
  const railWidth = isWide ? contentWidth : width;
  const perRow = postersPerRow(railWidth);
  const posterWidth = posterCardWidth(railWidth - gutter * 2, perRow);
  const trending = data.trending;
  const hotIds = new Set(trending.slice(0, 3).map((series) => series.id));
  const badgeFor = (series: Series, newRelease = false): PosterBadge | undefined => (hotIds.has(series.id) ? 'Hot' : newRelease || series.isNew ? 'New' : undefined);

  const slides: HeroSlide[] = data.banners.map((banner) => ({
    id: banner.id,
    title: banner.series.title,
    language: languageLabel(banner.series.language),
    tags: [genreLabel(banner.series.genre), languageLabel(banner.series.language), episodesLongLabel(banner.series)],
    synopsis: banner.series.hook,
    genre: { id: banner.series.genre, label: genreLabel(banner.series.genre) },
    imageUrl: banner.series.posterUrl,
    bannerUrl: banner.series.bannerUrl,
    onPlay: () => openSeries(banner.series.id),
    onOpen: () => openSeries(banner.series.id),
  }));

  // The × is per session: the bar, its dock and the bottom spacer all go, with no gap left behind.
  const resume = resumeItem && !dismissed[resumeItem.series.id] ? resumeItem : undefined;
  const genres = deriveGenres(data.catalogue);
  const isEmpty = slides.length === 0 && trending.length === 0 && data.newReleases.length === 0 && data.catalogue.length === 0;
  // Cards start just below whichever header is showing; full-bleed art runs behind it.
  const topPad = cardHero
    ? insets.top + (isWide ? APP_NAV_LAYOUT.topNavHeight + Spacing.two : HOME_LAYOUT.phoneHeaderHeight)
    : isWide
      ? APP_NAV_LAYOUT.topNavHeight + Spacing.six + Spacing.four
      : insets.top;
  // Room the docked bar needs. Phones put it inside the footer (gradient to the tab bar); desktop pads the page.
  const barSpace = CONTINUE_BAR.height + CONTINUE_BAR.offset;

  const showTheater = isWide && windowWidth >= Layout.breakpoints.desktop;
  const theaterBleedHeight = heroHeight + Math.round(windowHeight * 0.42);

  return (
    <View style={styles.root}>
      {isWide ? null : <HomeHeader topInset={insets.top} solid={scrolledPastHero} onSearch={() => router.push(ROUTES.search)} />}
      <ScrollView onScroll={onScroll} scrollEventThrottle={64} contentContainerStyle={[styles.scroll, { paddingBottom: resume && isWide ? barSpace : 0 }]}>
        {/* One theater photo under hero + Trending; soft fade into charcoal below. */}
        {showTheater ? (
          <View pointerEvents="none" aria-hidden style={[styles.theaterBleed, { width, height: theaterBleedHeight }]}>
            <Image
              source={{ uri: '/theater-stage.png' }}
              style={[StyleSheet.absoluteFill, styles.theaterZoom]}
              contentFit="cover"
            />
            <View style={[StyleSheet.absoluteFill, styles.theaterDim]} />
            <View style={[StyleSheet.absoluteFill, styles.theaterFade]} />
          </View>
        ) : null}

        <View style={[styles.heroColumn, { width }, showTheater ? styles.columnOverTheater : null]}>
          {isWide ? (
            <Text role="heading" aria-level={1} style={styles.visuallyHidden}>
              {HOME_COPY.brand}
            </Text>
          ) : null}
          {isEmpty ? <ErrorState title={HOME_COPY.emptyFeed} /> : null}

          {slides.length > 0 ? (
            <TheaterStageHero
              slides={slides}
              width={width}
              height={heroHeight}
              wide={showTheater}
              topInset={topPad}
              still={backdrop || !visible}
            />
          ) : (
            <View style={{ height: topPad + 56 }} />
          )}
        </View>

        <View
          style={[
            styles.column,
            { width: railWidth },
            isWide ? styles.columnWide : null,
            showTheater ? styles.railsOverTheater : null,
          ]}>
          {trending.length > 0 ? (
            <ContentRail
              title={HOME_COPY.trending}
              items={trending}
              keyOf={(s) => s.id}
              onViewAll={() => router.push(collectionHref(HOME_RAIL_IDS.trending))}
              gutter={gutter}
              arrows={isWide}
              renderItem={(series, index) => (
                <PosterCard
                  showSave
                  showHoverPlay
                  rank={index + 1}
                  id={series.id}
                  title={series.title}
                  imageUrl={series.posterUrl}
                  width={posterWidth}
                  onPress={() => openSeries(series.id)}
                />
              )}
            />
          ) : null}

          {data.newReleases.length > 0 ? (
            <ContentRail
              title={HOME_COPY.newReleases}
              items={data.newReleases}
              keyOf={(s) => s.id}
              onViewAll={() => router.push(collectionHref(HOME_RAIL_IDS.newReleases))}
              gutter={gutter}
              arrows={isWide}
              renderItem={(series) => (
                <PosterCard
                  showSave
                  showHoverPlay
                  id={series.id}
                  title={series.title}
                  imageUrl={series.posterUrl}
                  badge={badgeFor(series, true)}
                  width={posterWidth}
                  onPress={() => openSeries(series.id)}
                />
              )}
            />
          ) : null}

          {genres.length > 0 ? (
            <View role="radiogroup" aria-label={HOME_COPY.genreFilterLabel}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, { paddingHorizontal: gutter }]}>
                <GenreChip label={HOME_COPY.allGenres} selected={filter === 'all'} onPress={() => setFilter('all')} />
                {genres.map((genre) => (
                  <GenreChip key={genre.id} label={genre.label} selected={filter === genre.id} onPress={() => setFilter(genre.id)} />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {genreRails.rails
            .filter((rail) => rail.cards.length > 0)
            .map((rail) => (
              <ContentRail
                key={rail.id}
                title={rail.title}
                items={rail.cards}
                keyOf={(card) => card.series.id}
                onViewAll={() => openRail(rail)}
                gutter={gutter}
                arrows={isWide}
                renderItem={(card) => (
                  <PosterCard
                    showSave
                    showHoverPlay
                    id={card.series.id}
                    title={card.series.title}
                    imageUrl={card.series.posterUrl}
                    badge={badgeFor(card.series)}
                    width={posterWidth}
                    onPress={() => openSeries(card.series.id)}
                  />
                )}
              />
            ))}

          <View
            onLayout={(event) => setRailsEnd(event.nativeEvent.layout.y)}
            style={{ height: resume && !isWide ? barSpace : Spacing.four }}
          />
        </View>
        {isWide ? <HomeFooter year={new Date().getFullYear()} /> : null}
      </ScrollView>

      {resume && !backdrop ? (
        <View
          pointerEvents={pastRails ? 'none' : 'box-none'}
          aria-hidden={pastRails}
          testID="continue-dock"
          style={[styles.dock, HOVER_TRANSITION, { opacity: pastRails ? 0 : 1, transform: [{ translateY: pastRails ? CONTINUE_BAR.offset : 0 }] }]}>
          {/* Desktop docks a narrower bar; phones/tablets dock a capped bar (CONTINUE_BAR.nativeMaxWidth) at the standard gutter. */}
          <View style={[styles.dockInner, isWide ? styles.dockInnerWide : null]}>
            <ContinueBar
              seriesTitle={resume.series.title}
              episode={resume.lastWatched.number}
              progress={continueWatchingFraction(resume) ?? 0}
              onPress={() => router.push(resumeHref(resume.series.id))}
              onDismiss={() => dismissContinue(resume.series.id)}
              thumb={<ContinuePreview posterUrl={resume.series.posterUrl} sources={previewSources} />}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.dark.background },
  scroll: { alignItems: 'center', position: 'relative' },
  theaterBleed: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 0,
    overflow: 'hidden',
  },
  theaterZoom: {
    transform: [{ scale: 1.42 }],
  },
  theaterDim: {
    backgroundColor: 'rgba(22, 24, 26, 0.42)',
  },
  theaterFade: {
    backgroundColor: 'transparent',
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(180deg, rgba(22,24,26,0.15) 0%, rgba(22,24,26,0.28) 38%, rgba(22,24,26,0.72) 72%, #16181A 100%)',
        } as object)
      : null),
  },
  heroColumn: {},
  column: { gap: Spacing.four },
  columnWide: { gap: HOME_LAYOUT.wideSectionGap },
  columnOverTheater: { zIndex: 1 },
  railsOverTheater: {
    zIndex: 1,
    marginTop: Spacing.four,
  },
  chips: { gap: Spacing.two },
  skeletons: { padding: Spacing.three, gap: Spacing.three },
  skeletonRow: { flexDirection: 'row', gap: HOME_LAYOUT.cardGap },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: CONTINUE_BAR.offset,
    alignItems: 'center',
    // Native docks at the app's standard gutter; web keeps its tighter inset.
    paddingHorizontal: Platform.OS === 'web' ? Spacing.two : GUTTER_PHONE,
  },
  dockInner: { width: '100%', maxWidth: Platform.OS === 'web' ? 720 : CONTINUE_BAR.nativeMaxWidth },
  dockInnerWide: { maxWidth: 480 },
  visuallyHidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
});
