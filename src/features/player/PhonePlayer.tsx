import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTabBar } from '@/components/AppTabBar';
import { ComingSoonToast } from '@/components/ComingSoonToast';
import { APP_NAV_LAYOUT } from '@/constants/app-nav';
import { PHONE_PLAYER_COPY } from '@/constants/player';
import { PLAYER_COLORS, PLAYER_COPY, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { ForYouFeedList } from '@/features/for-you/ForYouFeedList';
import { shareSeries } from '@/features/for-you/share-series';
import { useScreenVisible } from '@/features/for-you/use-screen-visible';
import { useSeriesLike } from '@/features/for-you/use-series-likes';
import { episodeKeyAction } from '@/features/player/episodes-sheet';
import { EpisodesSheet } from '@/features/player/EpisodesSheet';
import { clampEpisode, hasPlayerAt, playerShortcutsOn } from '@/features/player/phone-player';
import { PlayerPage } from '@/features/player/PlayerPage';
import { PlayerTopBar } from '@/features/player/PlayerTopBar';
import { UnlockSheet } from '@/features/player/UnlockSheet';
import { similarSeries } from '@/features/player/up-next';
import { UpNextOverlay } from '@/features/player/UpNextOverlay';
import { useAutoplayNextSetting } from '@/features/player/use-autoplay-next-setting';
import { usePlayerKeyboard } from '@/features/player/use-player-keyboard';
import { useUpNext } from '@/features/player/use-up-next';
import { useWatchProgressSaver } from '@/features/progress/use-watch-progress-saver';
import { startSecondsFor } from '@/features/series/series-detail';
import type { SeriesNavigation } from '@/features/series/use-series-navigation';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useScreenReaderEnabled } from '@/hooks/use-screen-reader';
import { useToast } from '@/hooks/use-toast';
import { episodePlayUrl } from '@/lib/video-source';
import type { PlaybackSpeed, PlayerKeyAction, SeriesDetail, SeriesEpisode } from '@/types/series';

const IS_WEB = Platform.OS === 'web';

type PhonePlayerProps = {
  detail: SeriesDetail;
  /** From `?ep=` or the saved progress (`openingEpisode`). */
  initialEpisode: number;
  nav: SeriesNavigation;
};

/**
 * Wireframe 3.2 Player on phones: a vertical pager of the series' released episodes. Swipe up →
 * next, down → previous; tap → pause; double tap → like; the next open episode autoplays; a
 * locked one opens the Unlock sheet; progress is saved every 5 s (3.2 §1.1–1.4). The rail's
 * Episodes button opens the Episodes sheet (3.3).
 */
export function PhonePlayer({ detail, initialEpisode, nav }: PhonePlayerProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const window = useWindowDimensions();
  const toast = useToast();
  const isVisible = useScreenVisible();
  const isFocused = useIsFocused();
  const screenReader = useScreenReaderEnabled();
  const reducedMotion = useReducedMotion();
  const autoplayNext = useAutoplayNextSetting();
  const { series, episodes } = detail;
  const like = useSeriesLike(series);
  const saver = useWatchProgressSaver(series.id, episodes);
  const screenRef = useRef<View | null>(null);
  const episodesButtonRef = useRef<View | null>(null);
  const [active, setActive] = useState(initialEpisode);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  // Opened on a locked episode (by URL or Continue): the locked state and the sheet (3.1-AD, 3.2 §1.1).
  const [sheetEpisode, setSheetEpisode] = useState<number | null>(() =>
    episodes[initialEpisode - 1]?.isLocked ? initialEpisode : null,
  );

  // Wireframe 3.3. The video pauses while it's open and resumes on close if it was playing (3.3-A).
  const [episodesOpen, setEpisodesOpen] = useState(false);
  // Watch again (3.5): bumps so the finished episode's player starts over from 0.
  const [replayRequest, setReplayRequest] = useState<{ id: number; fromStart: boolean } | undefined>(undefined);

  const isLockedAt = (episode: number) => episodes[episode - 1]?.isLocked ?? false;
  const activeLocked = isLockedAt(active);
  const sheetOpen = sheetEpisode !== null;
  /** Any modal over the Player: the video pauses, shortcuts are off, only the modal's live region speaks. */
  const modalOpen = sheetOpen || episodesOpen;

  useEffect(() => {
    if (episodes[initialEpisode - 1]?.isLocked) toast.announce(PHONE_PLAYER_COPY.lockedAnnouncement(initialEpisode));
    // Only for the episode the screen opened on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSheet = (episode: number) => {
    setSheetEpisode(episode);
    toast.announce(PHONE_PLAYER_COPY.lockedAnnouncement(episode));
  };

  /** Swipes, autoplay, ↑ / ↓ and screen-reader actions all land here. Past either end stays put. */
  const goTo = (target: number) => {
    const episode = clampEpisode(target, episodes.length);
    if (episode === active) return;
    saver.flush('episode');
    setActive(episode);
    nav.setEpisode(episode);
    if (isLockedAt(episode)) {
      saver.setPlaying(false);
      openSheet(episode);
    } else {
      toast.announce(PHONE_PLAYER_COPY.episodeAnnouncement(episode, series.episodeCount));
    }
  };

  /**
   * Wireframe 3.5 over 3.2's seam (`afterEpisodeEnd`): next open → Up next, then `goTo` (the swipe
   * path) at 0 or on Play now; next locked → the Unlock sheet as before; last → "You finished it".
   */
  const upNext = useUpNext({
    episodes,
    active,
    autoplayNext,
    screenReader,
    modalOpen,
    isVisible,
    isFocused,
    regionRef: screenRef,
    afterCloseFocusRef: episodesButtonRef,
    announce: toast.announce,
    onPlay: (episode) => goTo(episode),
    onUnlock: openSheet,
    onReplay: () => setReplayRequest((previous) => ({ id: (previous?.id ?? 0) + 1, fromStart: true })),
  });

  const onEnded = () => {
    saver.flush('end');
    return upNext.episodeEnded(active);
  };

  /**
   * A key in the Episodes sheet (3.3): locked → only the toast (no Unlock sheet, nothing unlocks,
   * the Player stays); current → close and keep playing; open → close and jump there through the
   * same path as a swipe (URL, announcement, progress rules).
   */
  const selectEpisode = (episode: SeriesEpisode) => {
    const action = episodeKeyAction(episode, active);
    if (action === 'locked') {
      toast.show(SERIES_COPY.subscriptionSoon);
      return;
    }
    setEpisodesOpen(false);
    if (action === 'open') goTo(episode.number);
  };

  const share = async () => {
    const result = await shareSeries(series);
    if (result === 'copied') toast.show(SERIES_COPY.linkCopied);
    if (result === 'failed') toast.show(SERIES_COPY.shareFailed);
  };

  const keyboardOn = playerShortcutsOn({ isWeb: IS_WEB, isVisible, modalOpen });
  // A locked page has no player, so ↑ / ↓ are handled here for it.
  usePlayerKeyboard(keyboardOn && activeLocked, screenRef, (action: PlayerKeyAction) => {
    if (action === 'previousEpisode') goTo(active - 1);
    if (action === 'nextEpisode') goTo(active + 1);
  });

  const renderPage = (index: number, width: number, height: number) => {
    const episode = index + 1;
    const isActive = episode === active;
    const cover =
      isActive && upNext.state.kind !== 'none' ? (
        <UpNextOverlay
          state={upNext.state}
          series={series}
          endedEpisode={episode}
          nextEpisode={episodes[episode] ?? null}
          similar={similarSeries(detail.related, series.id)}
          paused={upNext.paused}
          variant="phone"
          width={width}
          bottomInset={0}
          playNowRef={upNext.playNowRef}
          nextRef={upNext.nextRef}
          headingRef={upNext.headingRef}
          onPlayNow={upNext.playNow}
          onCancel={upNext.cancel}
          onReplay={upNext.replay}
          onOpenSeries={nav.openSeries}
          onGoToSeries={() => nav.openSeries(series.id)}
          onFocusWithinChange={upNext.onFocusWithinChange}
        />
      ) : null;
    return (
      <PlayerPage
        series={series}
        episode={episode}
        isLocked={isLockedAt(episode)}
        width={width}
        height={height}
        isActive={isActive}
        hasPlayer={hasPlayerAt(episode, active)}
        suspended={!isVisible || modalOpen}
        source={episodePlayUrl(series.id, episode, episodes[episode - 1]?.streamUid)}
        startAt={startSecondsFor(detail.progress, episode)}
        speed={speed}
        keyboardEnabled={keyboardOn && isActive}
        onSpeedChange={setSpeed}
        onProgress={(seconds, duration) => saver.report(episode, seconds, duration)}
        onPlayingChange={saver.setPlaying}
        onSeeked={() => saver.flush('seek')}
        onEnded={onEnded}
        onComingSoon={toast.show}
        onLike={like.like}
        onEpisodes={() => setEpisodesOpen(true)}
        episodesButtonRef={episodesButtonRef}
        onShare={share}
        onNext={() => goTo(episode + 1)}
        onPrevious={() => goTo(episode - 1)}
        onUnlock={() => openSheet(episode)}
        cover={cover}
        onReplay={upNext.replay}
        playRequest={isActive ? replayRequest : undefined}
      />
    );
  };

  return (
    <View ref={screenRef} testID="player-screen" style={styles.screen}>
      <StatusBar style="light" />
      {/* The stage fills what the tab bar leaves, so controls, progress and the episode button sit above it. */}
      <View style={styles.stage}>
        <ForYouFeedList
          estimatedSize={{ width: window.width, height: window.height }}
          pageCount={episodes.length}
          activeIndex={active - 1}
          reducedMotion={reducedMotion}
          keyForPage={(index) => `episode-${index + 1}`}
          renderPage={renderPage}
          onActiveIndexChange={(index) => goTo(index + 1)}
        />
      </View>
      <AppTabBar activeTab="for-you" bottomInset={insets.bottom} onSelect={(tab) => router.navigate(tab.href)} />
      <PlayerTopBar
        title={PLAYER_COPY.title(series.title, active)}
        topInset={insets.top}
        onBack={() => nav.backToSeries(series.id)}
      />
      <ComingSoonToast
        toast={toast}
        announce={!modalOpen}
        bottomInset={insets.bottom + APP_NAV_LAYOUT.tabBarHeight + SERIES_LAYOUT.controlBarHeight * 3}
      />
      <EpisodesSheet
        open={episodesOpen}
        series={series}
        episodes={episodes}
        currentEpisode={active}
        reducedMotion={reducedMotion}
        toast={toast}
        returnFocusRef={episodesButtonRef}
        onClose={() => setEpisodesOpen(false)}
        onSelect={selectEpisode}
        onAutoUnlock={() => toast.show(SERIES_COPY.subscriptionSoon)}
      />
      <UnlockSheet
        episode={sheetEpisode}
        presentation="sheet"
        reducedMotion={reducedMotion}
        toast={toast}
        onClose={() => setSheetEpisode(null)}
        onComingSoon={() => toast.show(SERIES_COPY.subscriptionSoon)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PLAYER_COLORS.stage,
  },
  stage: { flex: 1 },
});
