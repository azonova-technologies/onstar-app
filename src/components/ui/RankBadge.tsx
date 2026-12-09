import { StyleSheet, Text, View } from 'react-native';

import { GradientBox } from '@/components/ui/gradient';
import { Colors, FontFamily, Gradients, Spacing } from '@/constants/theme';

/** Inset from the thumbnail's left and bottom edges. */
export const RANK_BADGE_INSET = Spacing.two;
const RANK_FONT_SIZE = 28;

/**
 * The rank number on a Trending thumbnail: bottom-left, inside the poster, so it never touches the
 * title below. One component for the Home rail and the "View all" grid. White numerals with a dark
 * shadow, over a soft bottom scrim, stay readable on bright artwork (sunset, snow, cloud).
 * Decorative: the card's accessible name already says "Number N".
 */
export function RankBadge({ rank }: { rank: number }) {
  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <GradientBox gradient={Gradients.rankScrim} style={styles.scrim} />
      <Text testID="rank-badge" style={styles.number}>
        {rank}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  number: {
    position: 'absolute',
    left: RANK_BADGE_INSET,
    bottom: RANK_BADGE_INSET - 4,
    fontFamily: FontFamily.displayExtraBold,
    fontSize: RANK_FONT_SIZE,
    lineHeight: RANK_FONT_SIZE + 4,
    color: Colors.dark.onVideo,
    textShadowColor: Colors.dark.textShadow,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
});
