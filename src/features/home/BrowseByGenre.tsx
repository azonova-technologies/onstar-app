import { StyleSheet, Text, View } from 'react-native';

import { PillButton } from '@/components/PillButton';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { GENRES } from '@/constants/taste-picker';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GenreId } from '@/types/taste-picker';

type BrowseByGenreProps = {
  gutter: number;
  onOpenGenre: (id: GenreId) => void;
};

/** Wrapped row of genre links at the bottom of Home. */
export function BrowseByGenre({ gutter, onOpenGenre }: BrowseByGenreProps) {
  const theme = useTheme();

  return (
    <View style={[styles.section, { paddingHorizontal: gutter }]}>
      <Text role="heading" aria-level={2} style={[styles.title, { color: theme.text }]}>
        {HOME_COPY.browseByGenre}
      </Text>
      <View style={styles.pills}>
        {GENRES.map((genre) => (
          <PillButton key={genre.id} role="link" label={genre.label} onPress={() => onOpenGenre(genre.id)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.railTitleFontSize,
    fontWeight: '800',
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: HOME_LAYOUT.cardGap,
  },
});
