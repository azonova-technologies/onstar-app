import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { LockIcon } from '@/components/icons/LockIcon';
import { PillButton } from '@/components/PillButton';
import { HOME_LAYOUT } from '@/constants/home';
import { SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { episodeRanges, rangeIndexFor } from '@/features/series/series-detail';
import { useTheme } from '@/hooks/use-theme';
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
}: EpisodeGridProps) {
  const theme = useTheme();
  const ranges = episodeRanges(episodes.length);
  const defaultIndex = rangeIndexFor(currentEpisode, undefined, episodes.length);
  // A chip the viewer picked stays picked until the page moves to another episode.
  const [picked, setPicked] = useState<{ index: number; forEpisode: number } | null>(null);
  const selectedIndex = picked && picked.forEpisode === currentEpisode ? picked.index : defaultIndex;
  const range = ranges[selectedIndex];
  const visible = range ? episodes.slice(range.start - 1, range.end) : [];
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
        </View>
      ) : null}

      {ranges.length > 0 ? (
        <View testID="episode-ranges" role="radiogroup" aria-label={SERIES_COPY.rangeGroupLabel}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {ranges.map((item, index) => (
              <PillButton
                key={item.label}
                role="radio"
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
              onPress={() => onSelect(episode)}
              style={(state: PressableInteractionState) => [
                styles.key,
                {
                  width: keyWidth,
                  backgroundColor: isCurrent ? theme.text : isLocked ? theme.backgroundElement : 'transparent',
                  borderColor: isLocked ? theme.backgroundSelected : theme.text,
                  opacity: pressableOpacity(state),
                },
              ]}>
              <Text
                style={[
                  styles.keyLabel,
                  { color: isCurrent ? theme.background : isLocked ? theme.textSecondary : theme.text },
                ]}>
                {episode.number}
              </Text>
              {isLocked ? (
                <View testID="episode-key-lock" style={styles.lock}>
                  <LockIcon color={theme.textSecondary} size={SERIES_LAYOUT.lockIconSize} />
                </View>
              ) : null}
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
    borderWidth: 1.5,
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
});
