import { useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { SaveIcon } from '@/components/icons/SaveIcon';
import { HeartIcon } from '@/components/icons/HeartIcon';
import { ShareIcon } from '@/components/icons/ShareIcon';
import { FOR_YOU_COLORS } from '@/constants/for-you';
import { HOME_LAYOUT } from '@/constants/home';
import { PLAYER_COPY, RELATED_DESKTOP_COUNT, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { useSeriesLike } from '@/features/for-you/use-series-likes';
import { useSeriesSave } from '@/features/for-you/use-series-saves';
import { Breadcrumb } from '@/features/genre/Breadcrumb';
import { genreLabel } from '@/features/home/home-feed';
import { SeriesPlayer } from '@/features/player/SeriesPlayer';
import { UnlockSheet } from '@/features/player/UnlockSheet';
import { similarSeries } from '@/features/player/up-next';
import { UpNextOverlay } from '@/features/player/UpNextOverlay';
import { useAutoplayNextSetting } from '@/features/player/use-autoplay-next-setting';
import { useUpNext } from '@/features/player/use-up-next';
import { useWatchProgressSaver } from '@/features/progress/use-watch-progress-saver';
import { EpisodeGrid } from '@/features/series/EpisodeGrid';
import { LockedEpisodeCard } from '@/features/series/LockedEpisodeCard';
import { RelatedSeries } from '@/features/series/RelatedSeries';
import { SeriesButton } from '@/features/series/SeriesButton';
import { freeEpisodesOf, nextLockedEpisode, nowPlayingMeta, startSecondsFor } from '@/features/series/series-detail';
import { SeriesSynopsis } from '@/features/series/SeriesSynopsis';
import type { SeriesNavigation } from '@/features/series/use-series-navigation';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useScreenReaderEnabled } from '@/hooks/use-screen-reader';
import { useTheme } from '@/hooks/use-theme';
import type { Toast } from '@/hooks/use-toast';
import { episodePlayUrl } from '@/lib/video-source';
import type { SeriesDetail } from '@/types/series';

type SeriesDesktopProps = {
  detail: SeriesDetail;
  /** The now-playing episode (from `?ep=` or the viewer's progress). */
  episode: number;
  contentWidth: number;
  isVisible: boolean;
  nav: SeriesNavigation;
  onShare: () => void;
  onComingSoon: (message?: string) => void;
  /** The page's toast, also drawn inside the Unlock dialog; `announce` reads Up next once (3.5-H). */
  toast: Pick<Toast, 'message' | 'id' | 'silent' | 'announce'>;
  /** The Unlock dialog opened / closed: the page's own live region goes quiet meanwhile. */
  onDialogChange?: (isOpen: boolean) => void;
};

export type DesktopColumns = {
  playerWidth: number;
  detailsWidth: number;
  keyColumns: number;
  relatedCardWidth: number;
};

/**
 * 3.1-P: a 9:16 player of up to 340 px beside the details. Between 768 and 1024 px the player
 * narrows first so 10 keys of 44 px still fit; the keys only drop a column if even that isn't enough.
 */
export function desktopColumns(contentWidth: number): DesktopColumns {
  const inner = contentWidth - HOME_LAYOUT.wideGutter * 2;
  const room = inner - SERIES_LAYOUT.columnGap - SERIES_LAYOUT.detailsMinWidth;
  const playerWidth = Math.round(Math.min(SERIES_LAYOUT.playerMaxWidth, Math.max(SERIES_LAYOUT.playerMinWidth, room)));
  const detailsWidth = inner - SERIES_LAYOUT.columnGap - playerWidth;
  const gap = SERIES_LAYOUT.desktopKeyGap;
  const fit = Math.floor((detailsWidth + gap) / (SERIES_LAYOUT.minTouchTarget + gap));
  const keyColumns = Math.max(1, Math.min(SERIES_LAYOUT.desktopColumns, fit));
  const relatedCardWidth = Math.floor(
    (inner - HOME_LAYOUT.cardGap * (RELATED_DESKTOP_COUNT - 1)) / RELATED_DESKTOP_COUNT,
  );
  return { playerWidth, detailsWidth, keyColumns, relatedCardWidth };
}

/** Page 8: desktop Series page with the inline player (≥ 768 px). */
export function SeriesDesktop({
  detail,
  episode,
  contentWidth,
  isVisible,
  nav,
  onShare,
  onComingSoon,
  toast,
  onDialogChange,
}: SeriesDesktopProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const like = useSeriesLike(detail.series);
  const save = useSeriesSave(detail.series.id, detail.series.releasedEpisodeCount);
  const lockedCardRef = useRef<View | null>(null);
  const reducedMotion = useReducedMotion();
  const autoplayNext = useAutoplayNextSetting();
  const saver = useWatchProgressSaver(detail.series.id, detail.episodes);
  const isFocused = useIsFocused();
  const screenReader = useScreenReaderEnabled();
  const playerBoxRef = useRef<View | null>(null);
  const playButtonRef = useRef<View | null>(null);
  // Up next → the next episode plays; Watch again → this one from 0 (3.5).
  const [playRequest, setPlayRequest] = useState<{ id: number; fromStart: boolean } | undefined>(undefined);
  const requestPlay = (fromStart: boolean) =>
    setPlayRequest((previous) => ({ id: (previous?.id ?? 0) + 1, fromStart }));
  /** The Unlock dialog (3.2 §1.2). `fromEnd`: nothing was pressed, so focus goes to the locked card on close. */
  const [unlock, setUnlockState] = useState<{ episode: number; fromEnd: boolean } | null>(null);
  const setUnlock = (next: { episode: number; fromEnd: boolean } | null) => {
    setUnlockState(next);
    onDialogChange?.(next !== null);
  };
  const { series, episodes } = detail;
  const { playerWidth, detailsWidth, keyColumns, relatedCardWidth } = desktopColumns(contentWidth);

  const episodeAt = (number: number) => episodes.find((candidate) => candidate.number === number) ?? null;
  const previous = episodeAt(episode - 1);
  const next = episodeAt(episode + 1);
  const lockedNext = nextLockedEpisode(episodes, episode);

  /**
   * ‹ / › buttons, ↑ / ↓ and episode keys: a locked target opens the Unlock dialog (3.2 §1.2).
   * Over a finished episode (Up next, after Cancel, "You finished it") the new one plays (3.5-F).
   */
  const goTo = (number: number) => {
    const target = episodeAt(number);
    if (!target) return;
    if (target.isLocked) setUnlock({ episode: target.number, fromEnd: false });
    else if (target.number !== episode) {
      saver.flush('episode');
      nav.setEpisode(target.number);
      if (upNext.state.kind !== 'none') requestPlay(false);
    }
  };

  /**
   * 3.5 over the shared seam (3.2-H): next open → Up next in the video panel, then the next episode
   * plays; locked → the dialog, then focus on the card (3.2-C); last → "You finished it".
   */
  const upNext = useUpNext({
    episodes,
    active: episode,
    autoplayNext,
    screenReader,
    modalOpen: unlock !== null,
    isVisible,
    isFocused,
    regionRef: playerBoxRef,
    afterCloseFocusRef: playButtonRef,
    announce: toast.announce,
    onPlay: (next) => {
      saver.flush('episode');
      nav.setEpisode(next);
      requestPlay(false);
    },
    onUnlock: (locked) => setUnlock({ episode: locked, fromEnd: true }),
    onReplay: () => requestPlay(true),
  });

  const onEnded = () => {
    saver.flush('end');
    return upNext.episodeEnded(episode);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <AppTopNav active={null} topInset={insets.top} />
      <ScrollView testID="series-desktop" style={styles.scroll}>
        <View style={[styles.column, { width: contentWidth, paddingHorizontal: HOME_LAYOUT.wideGutter }]}>
          <View style={styles.columns}>
            <View style={{ width: playerWidth, gap: Spacing.two + Spacing.one }}>
              <View ref={playerBoxRef} style={[styles.playerBox, { width: playerWidth, height: (playerWidth * 16) / 9 }]}>
                <SeriesPlayer
                  testID="series-player"
                  variant="full"
                  source={episodePlayUrl(series.id, episode, episodeAt(episode)?.streamUid)}
                  mediaKey={`${series.id}:${episode}`}
                  // Opens paused (3.1-AA), at the saved second (3.2 §1.2).
                  autoPlay={false}
                  startAt={startSecondsFor(detail.progress, episode)}
                  suspended={!isVisible || unlock !== null}
                  onProgress={(seconds, duration) => saver.report(episode, seconds, duration)}
                  onPlayingChange={saver.setPlaying}
                  onSeeked={() => saver.flush('seek')}
                  label={PLAYER_COPY.region(series.title, episode)}
                  onEnded={onEnded}
                  onComingSoon={onComingSoon}
                  playRequest={playRequest}
                  playButtonRef={playButtonRef}
                  onReplay={upNext.replay}
                  cover={
                    upNext.state.kind === 'none' ? null : (
                      <UpNextOverlay
                        state={upNext.state}
                        series={series}
                        endedEpisode={episode}
                        nextEpisode={next}
                        similar={similarSeries(detail.related, series.id)}
                        paused={upNext.paused}
                        variant="panel"
                        width={playerWidth}
                        playNowRef={upNext.playNowRef}
                        nextRef={upNext.nextRef}
                        headingRef={upNext.headingRef}
                        onPlayNow={upNext.playNow}
                        onCancel={upNext.cancel}
                        onReplay={upNext.replay}
                        onOpenSeries={nav.openSeries}
                        onFocusWithinChange={upNext.onFocusWithinChange}
                      />
                    )
                  }
                  keyboard={{
                    enabled: Platform.OS === 'web' && isVisible && unlock === null,
                    onPreviousEpisode: () => goTo(episode - 1),
                    onNextEpisode: () => goTo(episode + 1),
                  }}
                />
              </View>
              <View style={styles.stepRow}>
                {previous ? (
                  <SeriesButton
                    testID="previous-episode"
                    label={PLAYER_COPY.previousEpisode(previous.number)}
                    accessibilityLabel={PLAYER_COPY.previousEpisodeLabel(previous.number)}
                    variant="outline"
                    onPress={() => goTo(previous.number)}
                  />
                ) : (
                  <View />
                )}
                {next ? (
                  <SeriesButton
                    testID="next-episode"
                    label={PLAYER_COPY.nextEpisode(next.number)}
                    accessibilityLabel={PLAYER_COPY.nextEpisodeLabel(next.number, next.isLocked)}
                    variant="outline"
                    onPress={() => goTo(next.number)}
                  />
                ) : null}
              </View>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>{PLAYER_COPY.keyboardHint}</Text>
            </View>

            <View style={[styles.details, { width: detailsWidth }]}>
              <Breadcrumb
                current={series.title}
                onHome={nav.goHome}
                trail={[{ label: genreLabel(series.genre), onPress: () => nav.openGenre(series.genre) }]}
              />
              <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
                {series.title}
              </Text>
              <Text style={[styles.meta, { color: theme.textSecondary }]}>{nowPlayingMeta(series, episode)}</Text>
              <View style={styles.actions}>
                <SeriesButton
                  testID="series-like"
                  label={SERIES_COPY.like}
                  variant="outline"
                  pressed={like.isLiked}
                  onPress={like.toggle}
                  icon={(color) => <HeartIcon color={like.isLiked ? FOR_YOU_COLORS.liked : color} size={20} />}
                />
                <SeriesButton
                  testID="series-my-list"
                  label={SERIES_COPY.myList}
                  variant="outline"
                  pressed={save.isSaved}
                  onPress={save.toggle}
                  icon={(color) => <SaveIcon saved={save.isSaved} color={color} size={20} />}
                />
                <SeriesButton
                  testID="series-share"
                  label={SERIES_COPY.share}
                  accessibilityLabel={SERIES_COPY.shareLabel(series.title)}
                  variant="outline"
                  onPress={onShare}
                  icon={(color) => <ShareIcon color={color} size={20} />}
                />
              </View>
              <SeriesSynopsis synopsis={series.synopsis} clamp={false} />
              {lockedNext === null ? null : (
                <LockedEpisodeCard episode={lockedNext} cardRef={lockedCardRef} onComingSoon={() => onComingSoon()} />
              )}
              <EpisodeGrid
                episodes={episodes}
                freeEpisodes={freeEpisodesOf(series)}
                currentEpisode={episode}
                highlightCurrent
                columns={keyColumns}
                width={detailsWidth}
                gap={SERIES_LAYOUT.desktopKeyGap}
                onSelect={(target) => goTo(target.number)}
              />
            </View>
          </View>

          <RelatedSeries
            series={detail.related.slice(0, RELATED_DESKTOP_COUNT)}
            isWide
            cardWidth={relatedCardWidth}
            gutter={0}
            onOpenSeries={nav.openSeries}
          />
        </View>
      </ScrollView>
      <UnlockSheet
        episode={unlock?.episode ?? null}
        presentation="dialog"
        reducedMotion={reducedMotion}
        toast={toast}
        returnFocusRef={unlock?.fromEnd ? lockedCardRef : undefined}
        onClose={() => setUnlock(null)}
        onComingSoon={() => onComingSoon()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  column: {
    alignSelf: 'center',
    gap: Spacing.five,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.six,
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SERIES_LAYOUT.columnGap,
  },
  playerBox: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  stepRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.smallFontSize - 1,
  },
  details: {
    gap: SERIES_LAYOUT.sectionGap,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.wideTitleFontSize,
    fontWeight: '800',
  },
  meta: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.metaFontSize,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
