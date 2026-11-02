import { StyleSheet, Text, View } from 'react-native';

import { ICON_SIZE } from '@/constants/app-nav';
import { Fonts } from '@/constants/theme';
import type { IconProps } from '@/types/app-nav';

type WarningIconProps = IconProps & {
  /** The "!" inside the triangle (the page colour, so it reads as cut out). */
  markColor: string;
};

/** Warning triangle: a solid triangle with "!" in it (6.5 wireframe). Decorative. */
export function WarningIcon({ color, markColor, size = ICON_SIZE }: WarningIconProps) {
  const half = size / 2;
  const height = size * 0.88;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* A triangle from borders: transparent sides, a coloured bottom. */}
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: half,
          borderRightWidth: half,
          borderBottomWidth: height,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
          borderRadius: size * 0.06,
        }}
      />
      <Text
        style={[
          styles.mark,
          { color: markColor, fontSize: size * 0.5, lineHeight: size * 0.6, top: size * 0.3 },
        ]}>
        !
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    position: 'absolute',
    fontFamily: Fonts.sans,
    fontWeight: '900',
    textAlign: 'center',
  },
});
