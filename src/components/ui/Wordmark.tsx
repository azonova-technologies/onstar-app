import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing, Type } from '@/constants/theme';

const MARK = require('../../../assets/brand/onstar-mark-96.png');

/**
 * The OnStar name as type, with the logo mark before it when `logo` is set. This is the one place
 * the brand lockup is drawn (R1, R5); callers keep using `<Wordmark />`.
 */
export function Wordmark({ size = 24, heading = true, logo = false }: { size?: number; heading?: boolean; logo?: boolean }) {
  const name = (
    <Text
      role={heading ? 'heading' : undefined}
      aria-level={heading ? 1 : undefined}
      accessibilityLabel="OnStar"
      style={[Type.title1, { fontSize: size, lineHeight: Math.round(size * 1.25), color: Colors.dark.text }]}>
      On<Text style={{ color: Colors.dark.accentText }}>Star</Text>
    </Text>
  );
  if (!logo) return name;
  // The mark is about the cap height of the name, a touch taller so the star reads.
  const markSize = Math.round(size * 1.2);
  return (
    <View style={styles.row}>
      <Image source={MARK} style={{ width: markSize, height: markSize }} contentFit="contain" aria-hidden accessibilityIgnoresInvertColors />
      {name}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
