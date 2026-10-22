import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Box, lid and a vertical ribbon. */
export function GiftIcon({ color, size = ICON_SIZE }: IconProps) {
  const lidTop = size * 0.22;
  const lidHeight = size * 0.2;
  const bottom = size * 0.08;
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: lidTop,
          left: size * 0.1,
          width: size * 0.8,
          height: lidHeight,
          borderColor: color,
          borderWidth: ICON_STROKE,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: lidTop + lidHeight - ICON_STROKE,
          bottom,
          left: size * 0.16,
          right: size * 0.16,
          borderColor: color,
          borderWidth: ICON_STROKE,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: lidTop,
          bottom,
          left: (size - ICON_STROKE) / 2,
          width: ICON_STROKE,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
