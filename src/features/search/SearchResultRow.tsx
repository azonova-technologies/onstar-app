import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlayPauseGlyph } from '@/components/icons/PlayPauseGlyph';
import { SeriesPoster } from '@/components/SeriesPoster';
import { HOME_LAYOUT } from '@/constants/home';
import { SEARCH_COPY, SEARCH_LAYOUT } from '@/constants/search';
import { Fonts, Spacing } from '@/constants/theme';
import { searchResultMeta } from '@/features/search/search-catalogue';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { Series } from '@/types/home';
import type { PressableInteractionState } from '@/types/onboarding';

type SearchResultRowProps = {
  series: Series;
  onOpen: (seriesId: string) => void;
  onPlay: (seriesId: string) => void;
};

const POSTER_HEIGHT = Math.round(SEARCH_LAYOUT.resultPosterWidth / HOME_LAYOUT.posterAspectRatio);

/**
 * Wireframe 2.4 row: 9:16 poster, title, "60 eps · Revenge · Hindi", one-line hook, ▶.
 * The row (→ Series page) and ▶ (→ Player at EP 1) are siblings, never nested (decision G).
 */
export function SearchResultRow({ series, onOpen, onPlay }: SearchResultRowProps) {
  const theme = useTheme();
  const meta = searchResultMeta(series);

  return (
    <View style={[styles.row, { borderBottomColor: theme.backgroundSelected }]}>
      <Pressable
        role="link"
        aria-label={`${series.title}, ${meta}. ${series.hook}`}
        onPress={() => onOpen(series.id)}
        style={(state: PressableInteractionState) => [styles.main, { opacity: pressableOpacity(state) }]}>
        <SeriesPoster posterUrl={series.posterUrl} width={SEARCH_LAYOUT.resultPosterWidth} height={POSTER_HEIGHT} />
        <View style={styles.text}>
          <Text aria-hidden numberOfLines={2} style={[styles.title, { color: theme.text }]}>
            {series.title}
          </Text>
          <Text aria-hidden numberOfLines={1} style={[styles.meta, { color: theme.textSecondary }]}>
            {meta}
          </Text>
          <Text aria-hidden numberOfLines={1} style={[styles.hook, { color: theme.textSecondary }]}>
            {series.hook}
          </Text>
        </View>
      </Pressable>
      <Pressable
        role="button"
        aria-label={SEARCH_COPY.playLabel(series.title)}
        onPress={() => onPlay(series.id)}
        style={(state: PressableInteractionState) => [styles.play, { opacity: pressableOpacity(state) }]}>
        <PlayPauseGlyph kind="play" color={theme.text} size={SEARCH_LAYOUT.playIconSize} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: SEARCH_LAYOUT.resultRowPadding,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  main: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SEARCH_LAYOUT.resultGap,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.one,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.resultTitleFontSize,
    fontWeight: '700',
  },
  meta: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.smallFontSize,
  },
  hook: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.smallFontSize,
  },
  play: {
    width: SEARCH_LAYOUT.minTouchTarget,
    height: SEARCH_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
