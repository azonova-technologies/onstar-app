import { StyleSheet, Text, View } from 'react-native';

import { SPLASH_COPY, SPLASH_LAYOUT } from '@/constants/splash';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Typographic placeholder logo. Decorative — the app name next to it carries the meaning. */
export function BrandMark() {
  const theme = useTheme();

  return (
    <View
      testID="brand-mark"
      aria-hidden
      style={[styles.tile, { backgroundColor: theme.text }]}>
      <Text style={[styles.monogram, { color: theme.background }]}>{SPLASH_COPY.logoMonogram}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: SPLASH_LAYOUT.logoSize,
    height: SPLASH_LAYOUT.logoSize,
    borderRadius: SPLASH_LAYOUT.logoRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogram: {
    fontFamily: Fonts.sans,
    fontSize: SPLASH_LAYOUT.monogramFontSize,
    fontWeight: '800',
    letterSpacing: -1,
  },
});
