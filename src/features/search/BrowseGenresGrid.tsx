import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SEARCH_COPY, SEARCH_LAYOUT } from '@/constants/search';
import { GENRES } from '@/constants/taste-picker';
import { Fonts } from '@/constants/theme';
import { SearchSection } from '@/features/search/SearchSection';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';
import type { GenreId } from '@/types/taste-picker';

type BrowseGenresGridProps = {
  /** Width inside the gutters. */
  width: number;
  columns: number;
  onOpenGenre: (id: GenreId) => void;
};

/**
 * Wireframe 2.3 "Browse genres": every catalogue genre as a tile (decision F). Plain themed
 * tiles until genre artwork exists; the name is drawn in capitals but read normally.
 */
export function BrowseGenresGrid({ width, columns, onOpenGenre }: BrowseGenresGridProps) {
  const theme = useTheme();
  const tileWidth = Math.floor((width - SEARCH_LAYOUT.genreGap * (columns - 1)) / columns);
  const tileHeight = Math.max(SEARCH_LAYOUT.minTouchTarget, Math.round(tileWidth / SEARCH_LAYOUT.genreTileAspectRatio));

  return (
    <SearchSection testID="browse-genres" title={SEARCH_COPY.browseGenres}>
      <View role="list" style={styles.grid}>
        {GENRES.map((genre) => (
          <View key={genre.id} role="listitem">
            <Pressable
              role="link"
              aria-label={genre.label}
              onPress={() => onOpenGenre(genre.id)}
              style={(state: PressableInteractionState) => [
                styles.tile,
                {
                  width: tileWidth,
                  height: tileHeight,
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.backgroundSelected,
                  opacity: pressableOpacity(state),
                },
              ]}>
              <Text aria-hidden numberOfLines={1} style={[styles.label, { color: theme.text }]}>
                {genre.label.toUpperCase()}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    </SearchSection>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SEARCH_LAYOUT.genreGap,
  },
  tile: {
    borderRadius: SEARCH_LAYOUT.genreTileRadius,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: Fonts.mono,
    fontSize: SEARCH_LAYOUT.genreTileFontSize,
    fontWeight: '600',
    letterSpacing: 1,
  },
});
