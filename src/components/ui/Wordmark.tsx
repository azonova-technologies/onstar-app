import { Text } from 'react-native';

import { Colors, Type } from '@/constants/theme';

/**
 * The OnStar name as type. This is the one place to swap in the logo image once the client
 * supplies the file (R1, R5); callers keep using `<Wordmark />`.
 */
export function Wordmark({ size = 24, heading = true }: { size?: number; heading?: boolean }) {
  return (
    <Text
      role={heading ? 'heading' : undefined}
      aria-level={heading ? 1 : undefined}
      accessibilityLabel="OnStar"
      style={[Type.title1, { fontSize: size, lineHeight: Math.round(size * 1.25), color: Colors.dark.text }]}>
      On<Text style={{ color: Colors.dark.accentText }}>Star</Text>
    </Text>
  );
}
