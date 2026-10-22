import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Magnifier: a ring plus a 45° handle. */
export function SearchIcon({ color, size = ICON_SIZE }: IconProps) {
  const ring = size * 0.62;
  const handle = size * 0.34;
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.08,
          left: size * 0.08,
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          borderColor: color,
          borderWidth: ICON_STROKE,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.74,
          left: size * 0.56,
          width: handle,
          height: ICON_STROKE,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}
