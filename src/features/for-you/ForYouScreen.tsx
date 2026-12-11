import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APP_NAV_LAYOUT } from '@/constants/app-nav';
import { FOR_YOU_COLORS, FOR_YOU_COPY, FOR_YOU_LAYOUT, FOR_YOU_TIMING } from '@/constants/for-you';
import { playerHref, ROUTES } from '@/constants/routes';
import { Fonts, Layout, Spacing } from '@/constants/theme';
import { ActionRail } from '@/features/for-you/ActionRail';
import {
  clampIndex,
  isInPlayerWindow,
  isPlaybackWanted,
  shouldLoadMore,
  toggledIntent,
} from '@/features/for-you/feed-navigation';
import { FeedEndCard } from '@/features/for-you/FeedEndCard';
import { EpisodesPanel } from '@/features/for-you/EpisodesPanel';
import { ForYouCard } from '@/features/for-you/ForYouCard';
import { ForYouDesktopStage } from '@/features/for-you/ForYouDesktopStage';
import { ForYouFeedList } from '@/features/for-you/ForYouFeedList';
import { shareSeries } from '@/features/for-you/share-series';
import { StageButton } from '@/features/for-you/StageButton';
import { useFeedKeyboard } from '@/features/for-you/use-feed-keyboard';
import { useForYouFeed } from '@/features/for-you/use-for-you-feed';
import { useScreenVisible } from '@/features/for-you/use-screen-visible';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useLoopAdvance } from '@/features/for-you/use-loop-advance';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import type { Series } from '@/types/home';
import type { FeedFooterState, FeedKeyAction, ForYouItem, PlayIntent } from '@/types/for-you';

const NO_ITEMS: readonly ForYouItem[] = [];

/** Wireframe 2.2 For You: a full-screen swipe feed; each card plays the series' EP 1. */
export function ForYouScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const windowSize = useWindowDimensions();
  const { isWide, contentWidth } = useLayoutMetrics();
  const feed = useForYouFeed();
  const reducedMotion = useReducedMotion();
  const isVisible = useScreenVisible();

  const [activeIndex, setActiveIndex] = useState(0);
  const [intent, setIntent] = useState<PlayIntent>('auto');
  // C: sound on everywhere; a browser that blocks autoplay with sound gets muted playback + a hint.
  const [muted, setMuted] = useState(false);
  const [mutedByBrowser, setMutedByBrowser] = useState(false);
  const [progress, setProgress] = useState(0);
  const [episodesFor, setEpisodesFor] = useState<Series | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const announcementTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const items = feed.data?.pages.flatMap((page) => page.items) ?? NO_ITEMS;
  const footer: FeedFooterState | null =
    items.length === 0 ? null : feed.hasNextPage ? (feed.isFetchNextPageError ? 'load-more-failed' : 'loading-more') : 'end';
  const pageCount = items.length + (footer ? 1 : 0);
  const activeItem = items[activeIndex] ?? null;
  const wantsPlay = isPlaybackWanted(intent, reducedMotion);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = feed;

  // Light status bar over the dark video while this tab is showing.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('auto');
    }, []),
  );

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError && shouldLoadMore(activeIndex, items.length)) {
      fetchNextPage();
    }
  }, [activeIndex, items.length, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  useEffect(
    () => () => {
      if (announcementTimer.current) clearTimeout(announcementTimer.current);
    },
    [],
  );

  const announce = (message: string) => {
    setAnnouncement(message);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
    if (announcementTimer.current) clearTimeout(announcementTimer.current);
    announcementTimer.current = setTimeout(() => setAnnouncement(''), FOR_YOU_TIMING.toastMs);
  };

  /** Every move resets the new card: it starts from 0 and follows autoplay again. */
  const goTo = (index: number) => {
    const next = clampIndex(index, pageCount);
    if (next === activeIndex) return;
    setActiveIndex(next);
    setIntent('auto');
    setProgress(0);
  };
  const step = (delta: -1 | 1) => goTo(activeIndex + delta);

  // After 5 plays in a row of the same episode, move on to the next item (R14).
  useLoopAdvance({
    episodeKey: activeItem ? `${activeItem.series.id}:${activeItem.episode.number}` : null,
    progress,
    enabled: isVisible && wantsPlay && activeItem !== null,
    onAdvance: () => step(1),
  });

  const togglePlay = () => {
    if (!activeItem) return;
    setIntent(toggledIntent(wantsPlay));
    announce(wantsPlay ? FOR_YOU_COPY.paused : FOR_YOU_COPY.playing);
  };

  const toggleMute = () => {
    setMuted((value) => !value);
    setMutedByBrowser(false);
  };

  const onAutoplayBlocked = () => {
    setMuted(true);
    setMutedByBrowser(true);
  };

  const toggleLike = (item: ForYouItem) => useLikesStore.getState().toggle(item.series.id);
  const likeOnly = (item: ForYouItem) => useLikesStore.getState().like(item.series.id);

  const share = async (item: ForYouItem) => {
    const result = await shareSeries(item.series);
    if (result === 'copied') announce(FOR_YOU_COPY.linkCopied);
    if (result === 'failed') announce(FOR_YOU_COPY.shareFailed);
  };

  const openEpisodes = (item: ForYouItem) => setEpisodesFor(item.series);
  const openPlayer = (item: ForYouItem) => router.push(playerHref(item.series.id, item.episode.number));

  const onKey = (action: FeedKeyAction) => {
    if (action === 'next') step(1);
    else if (action === 'previous') step(-1);
    else if (action === 'toggle-play') togglePlay();
    else if (action === 'toggle-mute') toggleMute();
    else if (action === 'like' && activeItem) toggleLike(activeItem);
  };
  useFeedKeyboard(isVisible && pageCount > 0, onKey);

  const keyForPage = (index: number) => items[index]?.series.id ?? `footer-${footer ?? 'none'}`;

  const renderPage = (index: number, width: number, height: number) => {
    const item = items[index];
    if (!item) {
      return (
        <FeedEndCard
          state={footer ?? 'end'}
          width={width}
          height={height}
          onRetry={() => fetchNextPage()}
          onStartOver={() => goTo(0)}
          onHome={() => router.navigate(ROUTES.home)}
        />
      );
    }
    const isActive = index === activeIndex;
    return (
      <ForYouCard
        item={item}
        width={width}
        height={height}
        variant={isWide ? 'wide' : 'phone'}
        isActive={isActive}
        hasPlayer={isInPlayerWindow(index, activeIndex)}
        shouldPlay={isActive && isVisible && wantsPlay}
        wantsPlay={isActive && wantsPlay}
        muted={muted}
        reducedMotion={reducedMotion}
        showUnmuteHint={mutedByBrowser}
        topInset={isWide ? 0 : insets.top}
        progress={isActive ? progress : 0}
        onTogglePlay={togglePlay}
        onDoubleTapLike={() => likeOnly(item)}
        onToggleMute={toggleMute}
        onNext={() => step(1)}
        onPrevious={() => step(-1)}
        onProgress={setProgress}
        onPlayingChange={() => {}}
        onAutoplayBlocked={onAutoplayBlocked}
        onShare={() => share(item)}
        onEpisodes={() => openEpisodes(item)}
        onWatch={() => openPlayer(item)}
      />
    );
  };

  const renderBody = () => {
    // Width is unknown until the web page hydrates; the feed may still be loading.
    if (contentWidth === null || feed.isPending) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator aria-label={FOR_YOU_COPY.loading} color={FOR_YOU_COLORS.text} />
        </View>
      );
    }

    // A failed *later* page keeps the cards and shows a retry page at the end instead.
    if (feed.isError && items.length === 0) {
      return (
        <View style={[styles.centered, styles.message]}>
          <Text role="heading" aria-level={2} style={styles.messageTitle}>
            {FOR_YOU_COPY.errorTitle}
          </Text>
          <Text role="alert" style={styles.messageBody}>
            {FOR_YOU_COPY.errorBody}
          </Text>
          <StageButton label={FOR_YOU_COPY.retry} variant="solid" onPress={() => feed.refetch()} />
        </View>
      );
    }

    if (items.length === 0) {
      return (
        <View style={[styles.centered, styles.message]}>
          <Text style={styles.messageBody}>{FOR_YOU_COPY.emptyFeed}</Text>
        </View>
      );
    }

    if (isWide) {
      return (
        <ForYouDesktopStage
          estimatedHeight={windowSize.height - APP_NAV_LAYOUT.topNavHeight - insets.top}
          pageCount={pageCount}
          activeIndex={activeIndex}
          enabled={isVisible}
          keyForPage={keyForPage}
          renderPage={renderPage}
          onStep={step}
          rail={
            activeItem ? (
              <ActionRail
                series={activeItem.series}
                tone="page"
                onEpisodes={() => openEpisodes(activeItem)}
                onShare={() => share(activeItem)}
              />
            ) : null
          }
        />
      );
    }

    return (
      <ForYouFeedList
        estimatedSize={{
          width: contentWidth,
          height: windowSize.height - APP_NAV_LAYOUT.tabBarHeight - insets.bottom,
        }}
        pageCount={pageCount}
        activeIndex={activeIndex}
        reducedMotion={reducedMotion}
        keyForPage={keyForPage}
        renderPage={renderPage}
        onActiveIndexChange={goTo}
      />
    );
  };

  return (
    <View
      // Desktop: the Episodes panel sits beside the stage (not over it), so the video stays whole in a snug panel.
      style={[styles.screen, isWide ? styles.screenRow : null, { backgroundColor: isWide ? theme.background : FOR_YOU_COLORS.stage }]}
      testID="for-you-screen">
      {renderBody()}

      <EpisodesPanel
        series={episodesFor}
        wide={windowSize.width >= Layout.breakpoints.desktop}
        onClose={() => setEpisodesFor(null)}
        onSelect={(id, n) => {
          setEpisodesFor(null);
          router.push(playerHref(id, n));
        }}
      />

      {/* Phone: "For You" over the video (wireframe). Desktop: the top bar is shared, so name the page for screen readers. */}
      <View style={[styles.titleBar, { top: insets.top + Spacing.two }]}>
        <Text
          role="heading"
          aria-level={1}
          style={isWide || contentWidth === null ? styles.visuallyHidden : styles.title}>
          {FOR_YOU_COPY.title}
        </Text>
      </View>

      <Text aria-live="polite" accessibilityLiveRegion="polite" style={styles.visuallyHidden} testID="for-you-live-region">
        {announcement}
      </Text>
      {announcement === FOR_YOU_COPY.linkCopied || announcement === FOR_YOU_COPY.shareFailed ? (
        <View aria-hidden style={styles.toastRow}>
          <Text style={styles.toast}>{announcement}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  screenRow: {
    flexDirection: 'row',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FOR_YOU_COLORS.stage,
  },
  message: {
    gap: Spacing.three,
    padding: Spacing.four,
  },
  messageTitle: {
    color: FOR_YOU_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.seriesTitleFontSize,
    fontWeight: '800',
    textAlign: 'center',
  },
  messageBody: {
    color: FOR_YOU_COLORS.textSecondary,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.hookFontSize,
    textAlign: 'center',
  },
  titleBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  title: {
    color: FOR_YOU_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.titleFontSize,
    fontWeight: '700',
    lineHeight: FOR_YOU_LAYOUT.minTouchTarget,
    textShadowColor: FOR_YOU_COLORS.textShadow,
    textShadowRadius: 4,
  },
  toastRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: Spacing.six + Spacing.five,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  toast: {
    color: FOR_YOU_COLORS.text,
    backgroundColor: FOR_YOU_COLORS.chip,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.metaFontSize,
    fontWeight: '700',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    overflow: 'hidden',
  },
  // Screen-reader-only text: 1 px, clipped, no layout impact.
  visuallyHidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
  },
});
