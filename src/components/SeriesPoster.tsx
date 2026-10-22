import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { HOME_LAYOUT } from '@/constants/home';
import { useTheme } from '@/hooks/use-theme';

type SeriesPosterProps = {
  posterUrl: string | null;
  width: number;
  height: number;
};

/** Decorative: the card around it carries the accessible name. Themed tile until artwork exists. */
export function SeriesPoster({ posterUrl, width, height }: SeriesPosterProps) {
  const theme = useTheme();
  const box = { width, height, backgroundColor: theme.backgroundElement };

  if (!posterUrl) return <View aria-hidden testID="series-poster-placeholder" style={[styles.poster, box]} />;

  return (
    <Image
      aria-hidden
      source={posterUrl}
      contentFit="cover"
      transition={0}
      style={[styles.poster, box]}
    />
  );
}

const styles = StyleSheet.create({
  poster: {
    borderRadius: HOME_LAYOUT.posterRadius,
  },
});
