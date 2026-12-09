import { useRef, useState, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { EPISODES_SHEET_COPY, PLAYER_LAYOUT } from '@/constants/player';
import { SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { BottomSheet, SheetCloseButton } from '@/features/player/BottomSheet';
import { episodesSheetSubtitle } from '@/features/player/episodes-sheet';
import { EpisodeGrid } from '@/features/series/EpisodeGrid';
import { freeEpisodesOf } from '@/features/series/series-detail';
import { useTheme } from '@/hooks/use-theme';
import type { Toast } from '@/hooks/use-toast';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { Series } from '@/types/home';
import type { SeriesEpisode } from '@/types/series';

const IS_WEB = Platform.OS === 'web';

export type EpisodesSheetProps = {
  open: boolean;
  series: Series;
  /** Released episodes with `isLocked` already worked out (3.1-C, 3.2-F). */
  episodes: readonly SeriesEpisode[];
  /** The episode playing: its key is filled and its range is the default chip. */
  currentEpisode: number;
  reducedMotion: boolean | null;
  toast: Pick<Toast, 'message' | 'id' | 'silent'>;
  /** The rail's Episodes button: focus goes back there on close. */
  returnFocusRef: RefObject<View | null>;
  onClose: () => void;
  onSelect: (episode: SeriesEpisode) => void;
  /** The Auto-unlock row: "Subscription feature is coming soon" (payments are production-only). */
  onAutoUnlock: () => void;
};

/**
 * Wireframe 3.3 Episodes sheet over the Player (phones only): "Episodes" + ×, the subtitle, range
 * chips, a 6-column grid of keys and the Auto-unlock row. What a key does is the caller's
 * (`episodeKeyAction`); nothing here unlocks anything.
 */
export function EpisodesSheet({
  open,
  series,
  episodes,
  currentEpisode,
  reducedMotion,
  toast,
  returnFocusRef,
  onClose,
  onSelect,
  onAutoUnlock,
}: EpisodesSheetProps) {
  const theme = useTheme();
  const window = useWindowDimensions();
  const headingRef = useRef<Text | null>(null);
  // Starts from the window (the sheet is full width on phones), then follows the measured width.
  const [measured, setMeasured] = useState<number | null>(null);
  const gridWidth = measured ?? window.width - PLAYER_LAYOUT.episodesSheetPadding * 2;

  return (
    <BottomSheet
      visible={open}
      presentation="sheet"
      reducedMotion={reducedMotion}
      label={EPISODES_SHEET_COPY.heading}
      testID="episodes"
      onClose={onClose}
      toast={toast}
      headingRef={headingRef}
      returnFocusRef={returnFocusRef}
      panelStyle={styles.panel}>
      <View style={styles.header}>
        <Text
          ref={headingRef}
          role="heading"
          aria-level={2}
          {...(IS_WEB ? { tabIndex: -1 } : null)}
          style={[styles.title, { color: theme.text }]}>
          {EPISODES_SHEET_COPY.heading}
        </Text>
        <SheetCloseButton testID="episodes-close" onPress={onClose} />
      </View>
      <Text testID="episodes-subtitle" style={[styles.subtitle, { color: theme.textSecondary }]}>
        {episodesSheetSubtitle(series)}
      </Text>

      <ScrollView
        testID="episodes-scroll"
        onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <EpisodeGrid
          episodes={episodes}
          freeEpisodes={freeEpisodesOf(series)}
          currentEpisode={currentEpisode}
          highlightCurrent
          showHeader={false}
          columns={SERIES_LAYOUT.phoneColumns}
          width={gridWidth}
          gap={SERIES_LAYOUT.keyGap}
          onSelect={onSelect}
        />
      </ScrollView>

      <AutoUnlockRow onPress={onAutoUnlock} />
    </BottomSheet>
  );
}

/**
 * "Auto-unlock next episodes with coins": drawn unchecked, and it stays that way — a tap only
 * shows the toast (3.3-C). Not marked disabled, or React Native would block the toast (3.1-AB).
 */
function AutoUnlockRow({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      testID="episodes-auto-unlock"
      role="checkbox"
      aria-checked={false}
      accessibilityState={{ checked: false }}
      aria-label={EPISODES_SHEET_COPY.autoUnlock}
      onPress={onPress}
      style={(state) => [styles.autoUnlock, { borderTopColor: theme.backgroundSelected, opacity: pressableOpacity(state) }]}>
      <Text aria-hidden style={[styles.autoUnlockText, { color: theme.text }]}>
        {EPISODES_SHEET_COPY.autoUnlock}
      </Text>
      <View aria-hidden testID="episodes-auto-unlock-box" style={[styles.checkbox, { borderColor: theme.inputBorder }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    maxHeight: PLAYER_LAYOUT.episodesSheetMaxHeight,
    paddingHorizontal: PLAYER_LAYOUT.episodesSheetPadding,
    gap: Spacing.two + Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // The × keeps its 44 px target but lines up with the grid's right edge.
    marginRight: -Spacing.two,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.sectionTitleFontSize + 2,
    fontWeight: '800',
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.smallFontSize + 1,
    marginTop: -Spacing.two,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: Spacing.two,
  },
  autoUnlock: {
    minHeight: SERIES_LAYOUT.minTouchTarget + Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
  autoUnlockText: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '600',
  },
  checkbox: {
    width: PLAYER_LAYOUT.checkboxSize,
    height: PLAYER_LAYOUT.checkboxSize,
    borderRadius: 4,
    borderWidth: 2,
  },
});
