import { useState } from 'react';
import { ChevronRight, Play } from 'lucide-react-native';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { LockIcon } from '@/components/icons/LockIcon';
import { GenreChip } from '@/components/ui/Genre';
import { HOME_LAYOUT } from '@/constants/home';
import { SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { episodeRanges, rangeIndexFor } from '@/features/series/series-detail';
import { HOVER_TRANSITION, PRESS_SCALE } from '@/hooks/use-mouse-hover';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { tapHaptic } from '@/lib/haptics';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';
import type { SeriesEpisode } from '@/types/series';

type EpisodeGridProps = {
  episodes: readonly SeriesEpisode[];
  freeEpisodes: number;
  /** The episode the page is on: picks the default chip. */
  currentEpisode: number;
  /** Desktop and the Episodes sheet fill the now-playing key; the phone Series page doesn't (3.1-L, 3.3-G). */
  highlightCurrent: boolean;
  /** "Episodes" + "EP 1–4 free". The Episodes sheet draws its own header instead (3.3-H). */
  showHeader?: boolean;
  columns: number;
  /** Width the keys share. */
  width: number;
  gap: number;
  onSelect: (episode: SeriesEpisode) => void;
  /**
   * Desktop episode panel: square keys, the playing one blue-tinted with a small play mark, and an
   * "All episodes" switch beside the ranges. Other callers keep the default look.
   */
  panel?: boolean;
};

/** react-native-web passes `aria-current` to the DOM; React Native's types don't declare it. */
const currentProps = (isCurrent: boolean) =>
  (Platform.OS === 'web' && isCurrent ? { 'aria-current': 'true' } : {}) as object;

/**
 * 3.1-L: "Episodes" + "EP 1–4 free", range chips of 30 (radios), then the keys of that range.
 * Shared by the Series page (phone and desktop) and the Player's Episodes sheet (3.3).
 * Keys: current filled (when highlighted), locked greyed with a lock and still pressable (the
 * caller decides: toast or the Unlock dialog), open ones outlined.
 */
export function EpisodeGrid({
  episodes,
  freeEpisodes,
  currentEpisode,
  highlightCurrent,
  showHeader = true,
  columns,
  width,
  gap,
  onSelect,
  panel = false,
}: EpisodeGridProps) {
  const theme = useTheme();
  // P1 (2026-12-11): mouse hover lifts a key 2 px and tints its border; M7: a press sinks it (not under reduced motion).
  const reduced = useReducedMotion();
  const canLift = reduced === false;
  const ranges = episodeRanges(episodes.length);
  const defaultIndex = rangeIndexFor(currentEpisode, undefined, episodes.length);
  // A chip the viewer picked stays picked until the page moves to another episode.
  const [picked, setPicked] = useState<{ index: number; forEpisode: number } | null>(null);
  const selectedIndex = picked && picked.forEpisode === currentEpisode ? picked.index : defaultIndex;
  const [showAll, setShowAll] = useState(false);
  const range = ranges[selectedIndex];
  const visible = panel && showAll ? episodes : range ? episodes.slice(range.start - 1, range.end) : [];
  const keyWidth = Math.floor((width - gap * (columns - 1)) / columns);

  return (
    <View style={styles.section}>
      {showHeader ? (
        <View style={styles.header}>
          <Text role="heading" aria-level={2} style={[styles.heading, { color: theme.text }]}>
            {SERIES_COPY.episodes}
          </Text>
          {freeEpisodes > 0 ? (
            <Text
              aria-label={SERIES_COPY.freeRangeLabel(freeEpisodes)}
              style={[styles.free, { color: theme.textSecondary }]}>
              {SERIES_COPY.freeRange(freeEpisodes)}
            </Text>
          ) : null}
          {panel && ranges.length > 1 ? (
            <Pressable
              role="button"
              testID="all-episodes"
              aria-label={SERIES_COPY.allEpisodesLabel(showAll)}
              aria-pressed={showAll}
              onPress={() => setShowAll(!showAll)}
              style={(state: PressableInteractionState) => [styles.allEpisodes, { opacity: pressableOpacity(state) }]}>
              <Text style={[styles.free, { color: showAll ? theme.accentText : theme.text }]}>{SERIES_COPY.allEpisodes}</Text>
              <ChevronRight size={14} color={showAll ? theme.accentText : theme.text} aria-hidden />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* One range (a short series): no picker, the keys below already show every episode. */}
      {ranges.length > 1 && !(panel && showAll) ? (
        <View testID="episode-ranges" role="radiogroup" aria-label={SERIES_COPY.rangeGroupLabel}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {ranges.map((item, index) => (
              <GenreChip
                key={item.label}
                label={item.label}
                selected={index === selectedIndex}
                onPress={() => setPicked({ index, forEpisode: currentEpisode })}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View testID="episode-keys" style={[styles.keys, { gap }]}>
        {visible.map((episode) => {
          const isCurrent = highlightCurrent && episode.number === currentEpisode;
          const { isLocked } = episode;
          return (
            <Pressable
              key={episode.number}
              role="button"
              aria-label={SERIES_COPY.episodeKey(episode.number, { isLocked, isCurrent })}
              {...currentProps(isCurrent)}
              accessibilityState={isCurrent ? { selected: true } : undefined}
              onPress={() => {
                // M7: a light tap tells the finger this key is locked before the Unlock sheet opens.
                if (isLocked) tapHaptic();
                onSelect(episode);
              }}
              style={(state: PressableInteractionState) => [
                styles.key,
                HOVER_TRANSITION,
                {
                  width: keyWidth,
                  // Hierarchy: playing = Harbor, free = raised charcoal, locked = deeper charcoal (no border hover).
                  backgroundColor: isCurrent
                    ? panel
                      ? theme.accentSoft
                      : theme.accent
                    : isLocked
                      ? theme.background
                      : state.hovered
                        ? theme.surfaceRaised
                        : theme.backgroundSelected,
                  opacity: pressableOpacity(state),
                  transform: canLift && state.pressed ? [{ scale: PRESS_SCALE }] : [{ translateY: state.hovered && !isCurrent && canLift ? -2 : 0 }],
                },
                panel ? { height: keyWidth } : null,
              ]}>
              {(state: PressableInteractionState) => (
              <>
              <Text
                style={[
                  styles.keyLabel,
                  { color: isCurrent ? (panel ? theme.accentText : theme.onAccent) : isLocked ? theme.textSecondary : theme.text },
                ]}>
                {episode.number}
              </Text>
              {panel && isCurrent ? (
                <View testID="episode-key-playing" style={styles.playing}>
                  <Play size={SERIES_LAYOUT.playingIconSize} color={theme.accentText} fill={theme.accentText} aria-hidden />
                </View>
              ) : null}
              {isLocked ? (
                <View testID="episode-key-lock" style={styles.lock}>
                  <LockIcon color={state.hovered ? theme.text : theme.textSecondary} size={SERIES_LAYOUT.lockIconSize} />
                </View>
              ) : null}
              </>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two + Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.sectionTitleFontSize,
    fontWeight: '800',
  },
  free: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.smallFontSize,
  },
  chips: {
    gap: HOME_LAYOUT.cardGap,
  },
  keys: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  key: {
    minHeight: SERIES_LAYOUT.minTouchTarget,
    minWidth: SERIES_LAYOUT.minTouchTarget,
    borderRadius: SERIES_LAYOUT.keyRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyLabel: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.keyFontSize,
    fontWeight: '700',
  },
  lock: {
    position: 'absolute',
    top: 3,
    right: 4,
  },
  playing: {
    position: 'absolute',
    bottom: 4,
    right: 4,
  },
  allEpisodes: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: SERIES_LAYOUT.minTouchTarget,
  },
});
