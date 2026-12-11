import { LayoutGrid } from 'lucide-react-native';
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
  /**
   * Filter in place (Categories): an "All" tile comes first and the tiles act as one choice; pressing
   * one calls `onOpenGenre` (`ALL_GENRES` for All). Left out, each tile opens its genre page (Search).
   */
  selected?: GenreId | typeof ALL_GENRES;
};

/** The "All" choice of the Categories filter. */
export const ALL_GENRES = 'all';

/**
 * Wireframe 2.3 "Browse genres": every catalogue genre as a tile (decision F). Gradient tiles
 * with a Lucide icon (R25).
 */
export function BrowseGenresGrid({ width, columns, onOpenGenre, selected }: BrowseGenresGridProps) {
  const tileWidth = Math.floor((width - SEARCH_LAYOUT.genreGap * (columns - 1)) / columns);
  const filter = selected !== undefined;
  const tiles = filter ? [{ id: ALL_GENRES, label: SEARCH_COPY.allGenres }, ...GENRES] : GENRES;

  return (
    <SearchSection testID="browse-genres" title={SEARCH_COPY.browseGenres}>
      <View role={filter ? 'radiogroup' : 'list'} aria-label={filter ? SEARCH_COPY.browseGenres : undefined} style={styles.grid}>
        {tiles.map((genre) => (
          <View key={genre.id} role={filter ? undefined : 'listitem'}>
            <GenreTile
              id={genre.id}
              label={genre.label}
              width={tileWidth}
              selected={filter ? genre.id === selected : undefined}
              icon={
                genre.id === ALL_GENRES ? (
                  <LayoutGrid size={22} color={Colors.dark.onVideo} aria-hidden />
                ) : (
                  <GenreIcon id={genre.id} size={22} color={Colors.dark.onVideo} />
                )
              }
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
