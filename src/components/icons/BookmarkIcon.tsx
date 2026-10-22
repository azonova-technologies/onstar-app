import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Open-bottomed ribbon closed by a "^" notch. */
export function BookmarkIcon({ color, size = ICON_SIZE }: IconProps) {
  const width = size * 0.56;
  const height = size * 0.72;
  const top = size * 0.1;
  // A square whose diagonal equals the ribbon width.
  const notch = width / Math.SQRT2;
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top,
          left: (size - width) / 2,
          width,
          height,
          borderColor: color,
          borderWidth: ICON_STROKE,
          borderBottomWidth: 0,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: top + height - notch / 2,
          left: (size - notch) / 2,
          width: notch,
          height: notch,
          borderColor: color,
          borderTopWidth: ICON_STROKE,
          borderLeftWidth: ICON_STROKE,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}
