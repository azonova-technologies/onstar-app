import { StyleSheet, Text } from 'react-native';

import { GradientBox } from '@/components/ui/gradient';
import { Colors, Gradients, Spacing, Type } from '@/constants/theme';

/** Closing block of Home: a large "OnStar" wordmark on a gradient. Decorative; the page already names the brand. */
export function WordmarkFooter({ width }: { width: number }) {
  return (
    <GradientBox gradient={Gradients.wordmark} style={[styles.box, { width }]}>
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
