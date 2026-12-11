import { useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { ChevronIcon } from '@/components/icons/ChevronIcon';
import { PagedTrack } from '@/components/PagedTrack';
import { APP_NAV_LAYOUT } from '@/constants/app-nav';
import { SaveIcon } from '@/components/icons/SaveIcon';
import { HeartIcon } from '@/components/icons/HeartIcon';
import { ShareIcon } from '@/components/icons/ShareIcon';
import { FOR_YOU_COLORS } from '@/constants/for-you';
import { HOME_LAYOUT } from '@/constants/home';
import { PLAYER_COPY, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { GenreBadge } from '@/components/ui/Genre';
import { Colors, Fonts, Spacing, Type } from '@/constants/theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import { useSeriesLike } from '@/features/for-you/use-series-likes';
import { useSeriesSave } from '@/features/for-you/use-series-saves';
import { Breadcrumb } from '@/features/genre/Breadcrumb';
import { genreLabel } from '@/features/home/home-feed';
import { SeriesPlayer } from '@/features/player/SeriesPlayer';
import { StageBackButton } from '@/features/player/StageBackButton';
import { UnlockSheet } from '@/features/player/UnlockSheet';
import { similarSeries } from '@/features/player/up-next';
import { UpNextOverlay } from '@/features/player/UpNextOverlay';
import { useAutoplayNextSetting } from '@/features/player/use-autoplay-next-setting';
import { useUpNext } from '@/features/player/use-up-next';
import { useWatchProgressSaver } from '@/features/progress/use-watch-progress-saver';
import { EpisodeGrid } from '@/features/series/EpisodeGrid';
import { LockedEpisodeCard } from '@/features/series/LockedEpisodeCard';
import { SeriesButton } from '@/features/series/SeriesButton';
import { freeEpisodesOf, nextLockedEpisode, nowPlayingMeta, startSecondsFor } from '@/features/series/series-detail';
import { SeriesSynopsis } from '@/features/series/SeriesSynopsis';
import type { SeriesNavigation } from '@/features/series/use-series-navigation';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useScreenReaderEnabled } from '@/hooks/use-screen-reader';
import { useTheme } from '@/hooks/use-theme';
import type { Toast } from '@/hooks/use-toast';
import { episodePlayUrl } from '@/lib/video-source';
import type { PressableInteractionState } from '@/types/onboarding';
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
  /**
   * For You: this page is one card of a feed that pages between series. The top bar is already
   * drawn by the tabs, the episodes don't page (the feed does), ↑ / ↓ and the wheel move to the
   * next series, and the video starts on its own while it is the card on screen.
   */
  feed?: { active: boolean; onStep: (step: -1 | 1) => void };
};

export type DesktopColumns = {
  playerWidth: number;
  playerHeight: number;
  panelWidth: number;
  keyColumns: number;
};

/**
 * Desktop episode page (ReelShort-style): round back button, a 9:16 player as tall as the window
 * allows under the top bar, and a details panel of 300–400 px on the right. The player narrows
 * (keeping 9:16) when the centre is too thin for its height.
 */
export function desktopColumns(contentWidth: number, windowHeight: number): DesktopColumns {
  const inner = contentWidth - HOME_LAYOUT.wideGutter * 2;
  const panelWidth = Math.round(Math.min(SERIES_LAYOUT.panelMaxWidth, Math.max(SERIES_LAYOUT.panelMinWidth, inner * SERIES_LAYOUT.panelFraction)));
  const centre = inner - panelWidth - SERIES_LAYOUT.minTouchTarget - SERIES_LAYOUT.columnGap * 2;
  const tallest = Math.max(SERIES_LAYOUT.playerMinHeight, windowHeight - APP_NAV_LAYOUT.topNavHeight - SERIES_LAYOUT.playerViewportRoom);
  const playerWidth = Math.floor(Math.min(centre, (tallest * 9) / 16));
  return { playerWidth, playerHeight: Math.round((playerWidth * 16) / 9), panelWidth, keyColumns: SERIES_LAYOUT.panelColumns };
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
  feed,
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
  const { height: windowHeight } = useWindowDimensions();
  const { playerWidth, playerHeight, panelWidth, keyColumns } = desktopColumns(contentWidth, windowHeight);

  const episodeAt = (number: number) => episodes.find((candidate) => candidate.number === number) ?? null;
  const previous = episodeAt(episode - 1);
  const next = episodeAt(episode + 1);
  const lockedNext = nextLockedEpisode(episodes, episode);
  // Episodes carry a one-line hook at most; without it the panel shows the series plot.
  const plot = episodeAt(episode)?.cliffhanger;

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

  /** Set by a scroll or ‹ › step: the episode it lands on starts playing; picking from the grid opens paused (3.1-AA). */
  const [autoPlayStep, setAutoPlayStep] = useState(false);

  /** One episode's player. Only the page on screen reports progress, shows Up next and answers keys. */
  const renderPlayer = (number: number, active: boolean) => {
    const target = episodeAt(number);
    // A locked or missing neighbour is never played: a dark page while it slides past.
    if (!target || target.isLocked) return <View style={styles.emptyPage} />;
    return (
      <SeriesPlayer
        key={number}
        testID={active ? 'series-player' : undefined}
        variant="full"
        source={episodePlayUrl(series.id, number, target.streamUid)}
        mediaKey={`${series.id}:${number}`}
        // Opens paused (3.1-AA) unless a scroll brought it here; at the saved second (3.2 §1.2).
        autoPlay={active && (feed ? feed.active : autoPlayStep)}
        startAt={startSecondsFor(detail.progress, number)}
        suspended={!active || !isVisible || unlock !== null || (feed ? !feed.active : false)}
        onProgress={(seconds, duration) => active && saver.report(number, seconds, duration)}
        onPlayingChange={active ? saver.setPlaying : undefined}
        onSeeked={() => active && saver.flush('seek')}
        label={PLAYER_COPY.region(series.title, number)}
        onEnded={active ? onEnded : undefined}
        onComingSoon={onComingSoon}
        playRequest={active ? playRequest : undefined}
        playButtonRef={active ? playButtonRef : undefined}
        onReplay={upNext.replay}
        cover={
          !active || upNext.state.kind === 'none' ? null : (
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
          enabled: active && Platform.OS === 'web' && isVisible && unlock === null && (feed ? feed.active : true),
          onPreviousEpisode: () => (feed ? feed.onStep(-1) : goTo(episode - 1)),
          onNextEpisode: () => (feed ? feed.onStep(1) : goTo(episode + 1)),
        }}
      />
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {feed ? null : <AppTopNav active={null} topInset={insets.top} />}
      <ScrollView testID="series-desktop" style={styles.scroll}>
        <View testID="series-desktop-column" style={[styles.column, { width: contentWidth, paddingHorizontal: HOME_LAYOUT.wideGutter }]}>
          <View style={styles.columns}>
            <View style={styles.back}>
              <StageBackButton label={SERIES_COPY.back} onPress={nav.back} />
            </View>

            <View style={[styles.centre, { gap: Spacing.two + Spacing.one }]}>
              <View ref={playerBoxRef} style={[styles.playerBox, { width: playerWidth, height: playerHeight }]}>
                {feed ? (
                  renderPlayer(episode, true)
                ) : (
                  // Like the phone pager: scroll (wheel / trackpad) and the video slides to the next episode.
                  <PagedTrack
                    testID="episode-track"
                    index={episode - 1}
                    width={playerWidth}
                    height={playerHeight}
                    enabled={isVisible && unlock === null}
                    onStep={(step) => {
                      setAutoPlayStep(true);
                      goTo(episode + step);
                    }}
                    renderPage={(page, active) => renderPlayer(page + 1, active)}
                  />
                )}
                {/* Inside the video, above the track, so they stay put while the video slides. */}
                <View pointerEvents="box-none" style={styles.stepLayer}>
                  {previous ? (
                    <EpisodeStep
                      testID="previous-episode"
                      direction="previous"
                      accessibilityLabel={PLAYER_COPY.previousEpisodeLabel(previous.number)}
                      onPress={() => {
                        setAutoPlayStep(true);
                        goTo(previous.number);
                      }}
                    />
                  ) : (
                    <View />
                  )}
                  {next ? (
                    <EpisodeStep
                      testID="next-episode"
                      direction="next"
                      accessibilityLabel={PLAYER_COPY.nextEpisodeLabel(next.number, next.isLocked)}
                      onPress={() => {
                        setAutoPlayStep(true);
                        goTo(next.number);
                      }}
                    />
                  ) : null}
                </View>
              </View>
              {feed ? null : <Text style={[styles.hint, { color: theme.textSecondary }]}>{PLAYER_COPY.keyboardHint}</Text>}
            </View>

            <View testID="episode-panel" style={[styles.details, { width: panelWidth }]}>
              <Breadcrumb
                current={SERIES_COPY.episodeCrumb(episode)}
                onHome={nav.goHome}
                trail={[{ label: series.title, onPress: () => nav.openSeries(series.id) }]}
              />
              <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
                {SERIES_COPY.episodeTitle(episode, series.title)}
              </Text>
              <Text style={[styles.meta, { color: theme.textSecondary }]}>{nowPlayingMeta(series, episode)}</Text>
              <View style={styles.plot}>
                <Text role="heading" aria-level={2} style={[styles.plotHeading, { color: theme.text }]}>
                  {plot ? SERIES_COPY.plotOf(episode) : SERIES_COPY.plot}
                </Text>
                <SeriesSynopsis synopsis={plot ?? series.synopsis} clamp lines={3} />
              </View>
              <View style={styles.chips}>
                {/* The genre wears its Categories-tile colours and icon, so it reads as the way into that genre. */}
                <GenreBadge id={series.genre} label={genreLabel(series.genre)} onPress={() => nav.openGenre(series.genre)} />
                {series.tags.map((tag) => (
                  <Text key={tag} style={[styles.tag, { color: theme.textSecondary, borderColor: theme.border }]}>
                    {tag}
                  </Text>
                ))}
              </View>
              <View style={styles.actions}>
                <SeriesButton
                  testID="series-like"
                  label={String(like.count)}
                  accessibilityLabel={`${SERIES_COPY.like}, ${SERIES_COPY.likeCount(like.count)}`}
                  variant="outline"
                  pressed={like.isLiked}
                  onPress={like.toggle}
                  icon={(color) => <HeartIcon color={like.isLiked ? FOR_YOU_COLORS.liked : color} size={20} />}
                />
                <SeriesButton
                  testID="series-my-list"
                  label={SERIES_COPY.save}
                  accessibilityLabel={SERIES_COPY.myList}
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
              <EpisodeGrid
                panel
                episodes={episodes}
                freeEpisodes={freeEpisodesOf(series)}
                currentEpisode={episode}
                highlightCurrent
                columns={keyColumns}
                width={panelWidth}
                gap={SERIES_LAYOUT.desktopKeyGap}
                onSelect={(target) => goTo(target.number)}
              />
              {lockedNext === null ? null : (
                <LockedEpisodeCard episode={lockedNext} cardRef={lockedCardRef} onComingSoon={() => onComingSoon()} />
              )}
            </View>
          </View>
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
  },
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  column: {
    alignSelf: 'center',
    paddingTop: SERIES_LAYOUT.playerViewportRoom / 2,
    paddingBottom: Spacing.six,
  },
  back: {
    width: SERIES_LAYOUT.minTouchTarget,
    height: SERIES_LAYOUT.minTouchTarget,
    borderRadius: SERIES_LAYOUT.minTouchTarget / 2,
    backgroundColor: Colors.dark.backgroundSelected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centre: {
    flex: 1,
    alignItems: 'center',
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
  emptyPage: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  stepLayer: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
  },
  stepButton: {
    width: SERIES_LAYOUT.minTouchTarget,
    height: SERIES_LAYOUT.minTouchTarget,
    borderRadius: SERIES_LAYOUT.minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.videoControlBg,
    borderWidth: 1,
    borderColor: Colors.dark.videoBorder,
  },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.smallFontSize - 1,
  },
  details: {
    gap: SERIES_LAYOUT.sectionGap,
  },
  title: {
    ...Type.title2,
    fontSize: SERIES_LAYOUT.panelTitleFontSize,
    lineHeight: SERIES_LAYOUT.panelTitleFontSize + 6,
  },
  plot: {
    gap: Spacing.one,
  },
  plotHeading: {
    ...Type.bodyStrong,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  tag: {
    ...Type.caption,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three - Spacing.one,
    paddingVertical: Spacing.one + Spacing.half,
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

/** ‹ / › over the video's left and right edges: the previous or next episode. */
function EpisodeStep({ testID, direction, accessibilityLabel, onPress }: { testID: string; direction: 'previous' | 'next'; accessibilityLabel: string; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      testID={testID}
      aria-label={accessibilityLabel}
      onPress={onPress}
      style={(state: PressableInteractionState) => [styles.stepButton, { opacity: pressableOpacity(state) }]}>
      <ChevronIcon direction={direction === 'previous' ? 'left' : 'right'} color={Colors.dark.onVideo} />
    </Pressable>
  );
}
