import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { SaveIcon } from '@/components/icons/SaveIcon';
import { PlayPauseGlyph } from '@/components/icons/PlayPauseGlyph';
import { ShareIcon } from '@/components/icons/ShareIcon';
import { SeriesPoster } from '@/components/SeriesPoster';
import { GenreBadge } from '@/components/ui/Genre';
import { HOME_LAYOUT } from '@/constants/home';
import { SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { useSeriesSave } from '@/features/for-you/use-series-saves';
import { genreLabel } from '@/features/home/home-feed';
import { SeriesPlayer } from '@/features/player/SeriesPlayer';
import { EpisodeGrid } from '@/features/series/EpisodeGrid';
import { RelatedSeries } from '@/features/series/RelatedSeries';
import { SeriesButton } from '@/features/series/SeriesButton';
import { currentEpisodeOf, freeEpisodesOf, seriesMeta } from '@/features/series/series-detail';
import { SeriesSynopsis } from '@/features/series/SeriesSynopsis';
import type { SeriesNavigation } from '@/features/series/use-series-navigation';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import { episodePlayUrl } from '@/lib/video-source';
import type { PressableInteractionState } from '@/types/onboarding';
import type { SeriesDetail } from '@/types/series';

type SeriesPhoneProps = {
  detail: SeriesDetail;
  contentWidth: number;
  /** False while another screen covers this one: the trailer pauses. */
  isVisible: boolean;
  nav: SeriesNavigation;
  onShare: () => void;
  onComingSoon: () => void;
};

/** Wireframe 3.1 (< 768 px). */
export function SeriesPhone({ detail, contentWidth, isVisible, nav, onShare, onComingSoon }: SeriesPhoneProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [coverFailed, setCoverFailed] = useState(false);
  const save = useSeriesSave(detail.series.id, detail.series.releasedEpisodeCount);
  const { series } = detail;

  const gutter = HOME_LAYOUT.mobileGutter;
  const inner = contentWidth - gutter * 2;
  const coverHeight = Math.round(contentWidth * SERIES_LAYOUT.coverAspect) + insets.top;
  const relatedWidth = Math.floor((inner - HOME_LAYOUT.cardGap * 2) / 3);
  const current = currentEpisodeOf(detail);
  const playLabel = detail.progress ? SERIES_COPY.continueEpisode(current) : SERIES_COPY.playEpisode(1);
  const playEpisode = detail.progress ? current : 1;
  // 3.1-K: a muted trailer loop unless Reduce Motion is on (or not known yet) or the video fails.
  const showTrailer = reducedMotion === false && !coverFailed;

  return (
    <ScrollView
      testID="series-phone"
      style={styles.scroll}
      contentContainerStyle={[styles.content, { width: contentWidth, paddingBottom: insets.bottom + Spacing.five }]}>
      <View style={[styles.cover, { height: coverHeight, backgroundColor: theme.backgroundElement }]}>
        {showTrailer ? (
          <SeriesPlayer
            testID="series-cover-video"
            variant="background"
            source={episodePlayUrl(series.id, 1, detail.episodes[0]?.streamUid)}
            autoPlay
            suspended={!isVisible}
            label={series.title}
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <View testID="series-cover-static" style={StyleSheet.absoluteFill}>
            <SeriesPoster posterUrl={series.posterUrl} width={contentWidth} height={coverHeight} />
          </View>
        )}
        <View style={[styles.coverBar, { top: insets.top + Spacing.two }]}>
          <View style={[styles.coverButton, { backgroundColor: theme.background }]}>
            <BackButton label={SERIES_COPY.back} onPress={nav.back} />
          </View>
          <View style={[styles.coverButton, { backgroundColor: theme.background }]}>
            <Pressable
              testID="series-share"
              role="button"
              aria-label={SERIES_COPY.shareLabel(series.title)}
              onPress={onShare}
              style={(state: PressableInteractionState) => [styles.shareButton, { opacity: pressableOpacity(state) }]}>
              <ShareIcon color={theme.text} size={20} />
            </Pressable>
          </View>
        </View>
      </View>

      <View style={[styles.body, { paddingHorizontal: gutter }]}>
        <View style={styles.titleBlock}>
          <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
            {series.title}
          </Text>
          {/* M2: the genre as its Categories badge (a link to it), then the rest of the line. */}
          <View style={styles.metaRow}>
            <GenreBadge id={series.genre} label={genreLabel(series.genre)} onPress={() => nav.openGenre(series.genre)} />
            <Text style={[styles.meta, styles.metaText, { color: theme.textSecondary }]}>{seriesMeta(series, { withGenre: false })}</Text>
          </View>
        </View>
        <SeriesSynopsis synopsis={series.synopsis} clamp />

        <View style={styles.playRow}>
          <SeriesButton
            testID="series-play"
            label={playLabel}
            variant="primary"
            grow
            height={SERIES_LAYOUT.playButtonHeight}
            icon={(color) => <PlayPauseGlyph color={color} size={18} kind="play" />}
            onPress={() => nav.openPlayer(series.id, playEpisode)}
          />
          <SeriesButton
            testID="series-save"
            accessibilityLabel={SERIES_COPY.saveLabel(series.title)}
            variant="outline"
            pressed={save.isSaved}
            height={SERIES_LAYOUT.playButtonHeight}
            icon={(color) => <SaveIcon saved={save.isSaved} color={color} size={22} />}
            onPress={save.toggle}
          />
        </View>

        <EpisodeGrid
          episodes={detail.episodes}
          freeEpisodes={freeEpisodesOf(series)}
          currentEpisode={current}
          highlightCurrent={false}
          columns={SERIES_LAYOUT.phoneColumns}
          width={inner}
          gap={SERIES_LAYOUT.keyGap}
          onSelect={(episode) => (episode.isLocked ? onComingSoon() : nav.openPlayer(series.id, episode.number))}
        />
      </View>

      <RelatedSeries
        series={detail.related}
        isWide={false}
        cardWidth={relatedWidth}
        gutter={gutter}
        onOpenSeries={nav.openSeries}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  content: {
    alignSelf: 'center',
    gap: SERIES_LAYOUT.sectionGap + Spacing.one,
  },
  cover: {
    overflow: 'hidden',
  },
  coverBar: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  coverButton: {
    borderRadius: SERIES_LAYOUT.coverButtonSize / 2,
    width: SERIES_LAYOUT.coverButtonSize,
    height: SERIES_LAYOUT.coverButtonSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: SERIES_LAYOUT.sectionGap,
  },
  titleBlock: {
    gap: Spacing.one,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.titleFontSize,
    fontWeight: '800',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.two },
  metaText: { flexShrink: 1 },
  meta: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.metaFontSize,
  },
  playRow: {
    flexDirection: 'row',
    gap: Spacing.two + Spacing.one,
  },
  shareButton: {
    width: SERIES_LAYOUT.coverButtonSize,
    height: SERIES_LAYOUT.coverButtonSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
