import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** House: a "^" roof (a square's top + left borders turned 45°) over three walls. */
export function HomeIcon({ color, size = ICON_SIZE }: IconProps) {
  const roof = size * 0.55;
  const body = size * 0.56;
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.2,
          left: (size - roof) / 2,
          width: roof,
          height: roof,
          borderColor: color,
          borderTopWidth: ICON_STROKE,
          borderLeftWidth: ICON_STROKE,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.08,
          left: (size - body) / 2,
          width: body,
          height: size * 0.42,
          borderColor: color,
          borderWidth: ICON_STROKE,
          borderTopWidth: 0,
        }}
      />
    </View>
  );
}
