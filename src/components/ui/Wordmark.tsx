import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing, Type } from '@/constants/theme';

const MARK = require('../../../assets/brand/onstar-mark-96.png');
const LOGO = require('../../../assets/brand/onstar-logo.png');

/**
 * The OnStar lockup: 3D play-star mark + wordmark. Default is mark + name (nav, footer, headers).
 * Pass `logo={false}` only when type alone is required. This is the one place the brand lockup is drawn.
 */
export function Wordmark({ size = 24, heading = true, logo = true }: { size?: number; heading?: boolean; logo?: boolean }) {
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
  // Full 3D mark is slightly taller than the wordmark cap height so the star reads.
  const markSize = Math.round(size * 1.35);
  return (
    <View style={styles.row}>
      <Image source={LOGO} style={{ width: markSize, height: markSize }} contentFit="contain" aria-hidden accessibilityIgnoresInvertColors />
      {name}
    </View>
  );
}

/** Compact square mark when the full logo is too heavy (favicons, tiny chips). */
export function WordmarkMark({ size = 24 }: { size?: number }) {
  return <Image source={MARK} style={{ width: size, height: size }} contentFit="contain" aria-hidden accessibilityIgnoresInvertColors />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
