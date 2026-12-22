import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { GradientBox } from '@/components/ui/gradient';
import { Colors, Gradients, Spacing, Type } from '@/constants/theme';

const LOGO = require('../../../assets/brand/onstar-logo.png');

/** Closing block of Home: a large "OnStar TV" wordmark on a gradient. Decorative; the page already names the brand. */
/**
 * `bottomPad` makes room for the docked Continue-watching bar: the gradient keeps going to the very bottom
 * edge (no black band above the tab bar) while the text stays clear of the bar.
 */
export function WordmarkFooter({ width, bottomPad = 0 }: { width: number; bottomPad?: number }) {
  const wordSize = Math.min(96, Math.round(width * 0.13));
  return (
    <GradientBox gradient={Gradients.wordmark} style={[styles.box, { width, height: 240 + bottomPad, paddingBottom: bottomPad }]}>
      <View style={styles.lockup}>
        <Image source={LOGO} style={{ width: wordSize, height: wordSize }} contentFit="contain" aria-hidden accessibilityIgnoresInvertColors />
        <Text aria-hidden style={[Type.display, styles.word, { fontSize: wordSize, lineHeight: Math.min(108, Math.round(width * 0.15)) }]}>
          On<Text style={{ color: Colors.dark.accentText }}>Star</Text>
          <Text style={{ fontSize: Math.round(wordSize * 0.5), fontWeight: '400', letterSpacing: 0, color: Colors.dark.textSecondary }}> TV</Text>
        </Text>
      </View>
      <Text aria-hidden style={[Type.caption, { color: Colors.dark.textSecondary }]}>
        Short dramas. Big feelings.
      </Text>
    </GradientBox>
  );
}

const styles = StyleSheet.create({
  box: { height: 240, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  word: { color: Colors.dark.text, letterSpacing: -2 },
});
