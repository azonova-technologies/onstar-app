import { StyleSheet, Text } from 'react-native';

import { GradientBox } from '@/components/ui/gradient';
import { Colors, Gradients, Spacing, Type } from '@/constants/theme';

/** Closing block of Home: a large "OnStar" wordmark on a gradient. Decorative; the page already names the brand. */
/**
 * `bottomPad` makes room for the docked Continue-watching bar: the gradient keeps going to the very bottom
 * edge (no black band above the tab bar) while the text stays clear of the bar.
 */
export function WordmarkFooter({ width, bottomPad = 0 }: { width: number; bottomPad?: number }) {
  return (
    <GradientBox gradient={Gradients.wordmark} style={[styles.box, { width, height: 240 + bottomPad, paddingBottom: bottomPad }]}>
      <Text aria-hidden style={[Type.display, styles.word, { fontSize: Math.min(96, Math.round(width * 0.15)), lineHeight: Math.min(108, Math.round(width * 0.17)) }]}>
        OnStar
      </Text>
      <Text aria-hidden style={[Type.caption, { color: Colors.dark.textSecondary }]}>
        Short dramas. Big feelings.
      </Text>
    </GradientBox>
  );
}

const styles = StyleSheet.create({
  box: { height: 240, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  word: { color: Colors.dark.text, letterSpacing: -2 },
});
