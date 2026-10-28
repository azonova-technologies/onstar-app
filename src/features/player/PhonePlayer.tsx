import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ComingSoonToast } from '@/components/ComingSoonToast';
import { PHONE_PLAYER_COPY } from '@/constants/player';
import { PLAYER_COLORS, PLAYER_COPY, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { ForYouFeedList } from '@/features/for-you/ForYouFeedList';
import { shareSeries } from '@/features/for-you/share-series';
import { useScreenVisible } from '@/features/for-you/use-screen-visible';
import { useSeriesLike } from '@/features/for-you/use-series-likes';
import { afterEpisodeEnd } from '@/features/player/episode-end';
import { episodeKeyAction } from '@/features/player/episodes-sheet';
import { EpisodesSheet } from '@/features/player/EpisodesSheet';
import { clampEpisode, hasPlayerAt, nextLine, playerShortcutsOn } from '@/features/player/phone-player';
import { PlayerPage } from '@/features/player/PlayerPage';
import { PlayerTopBar } from '@/features/player/PlayerTopBar';
import { UnlockSheet } from '@/features/player/UnlockSheet';
import { useAutoplayNextSetting } from '@/features/player/use-autoplay-next-setting';
import { usePlayerKeyboard } from '@/features/player/use-player-keyboard';
import { useWatchProgressSaver } from '@/features/progress/use-watch-progress-saver';
import { startSecondsFor } from '@/features/series/series-detail';
import type { SeriesNavigation } from '@/features/series/use-series-navigation';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useToast } from '@/hooks/use-toast';
import { episodeVideoUrl } from '@/lib/video-source';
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
  const window = useWindowDimensions();
  const toast = useToast();
  const isVisible = useScreenVisible();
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

  /** Wireframe 3.2 rule 2, through the one seam 3.5 Up next will extend (`afterEpisodeEnd`). */
  const onEnded = () => {
    saver.flush('end');
    const outcome = afterEpisodeEnd(episodes, active, autoplayNext);
    if (outcome.kind === 'advance') goTo(outcome.episode);
    if (outcome.kind === 'locked') openSheet(outcome.episode);
    return false;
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
        source={episodeVideoUrl(series.id, episode)}
        startAt={startSecondsFor(detail.progress, episode)}
        speed={speed}
        caption={nextLine(series, episodes, episode)}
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
      />
    );
  };

  return (
    <View ref={screenRef} testID="player-screen" style={styles.screen}>
      <StatusBar style="light" />
      <ForYouFeedList
        estimatedSize={{ width: window.width, height: window.height }}
        pageCount={episodes.length}
        activeIndex={active - 1}
        reducedMotion={reducedMotion}
        keyForPage={(index) => `episode-${index + 1}`}
        renderPage={renderPage}
        onActiveIndexChange={(index) => goTo(index + 1)}
      />
      <PlayerTopBar
        title={PLAYER_COPY.title(series.title, active)}
        topInset={insets.top}
        onBack={() => nav.backToSeries(series.id)}
        onGoToSeries={() => nav.openSeries(series.id)}
        onComingSoon={toast.show}
      />
      <ComingSoonToast
        toast={toast}
        announce={!modalOpen}
        bottomInset={insets.bottom + SERIES_LAYOUT.controlBarHeight * 3}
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
});
