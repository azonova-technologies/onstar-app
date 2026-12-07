import { StyleSheet, View } from 'react-native';

import { GenreTile } from '@/components/ui/Genre';
import { GenreIcon } from '@/components/ui/genre-icons';

import { SEARCH_COPY, SEARCH_LAYOUT } from '@/constants/search';
import { GENRES } from '@/constants/taste-picker';
import { Colors } from '@/constants/theme';
import { SearchSection } from '@/features/search/SearchSection';
import type { GenreId } from '@/types/taste-picker';

type BrowseGenresGridProps = {
  /** Width inside the gutters. */
  width: number;
  columns: number;
  onOpenGenre: (id: GenreId) => void;
};

/**
 * Wireframe 2.3 "Browse genres": every catalogue genre as a tile (decision F). Gradient tiles
 * with a Lucide icon (R25).
 */
export function BrowseGenresGrid({ width, columns, onOpenGenre }: BrowseGenresGridProps) {
  const tileWidth = Math.floor((width - SEARCH_LAYOUT.genreGap * (columns - 1)) / columns);

  return (
    <SearchSection testID="browse-genres" title={SEARCH_COPY.browseGenres}>
      <View role="list" style={styles.grid}>
        {GENRES.map((genre) => (
          <View key={genre.id} role="listitem">
            <GenreTile
              id={genre.id}
              label={genre.label}
              width={tileWidth}
              icon={<GenreIcon id={genre.id} size={22} color={Colors.dark.onVideo} />}
              onPress={() => onOpenGenre(genre.id)}
            />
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
});
