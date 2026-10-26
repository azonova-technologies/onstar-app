import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Open-topped tray with an arrow leaving it (wireframe 2.2 Share). */
export function ShareIcon({ color, size = ICON_SIZE }: IconProps) {
  const trayWidth = size * 0.66;
  const trayHeight = size * 0.42;
  const head = size * 0.28;
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.06,
          left: (size - trayWidth) / 2,
          width: trayWidth,
          height: trayHeight,
          borderColor: color,
          borderWidth: ICON_STROKE,
          borderTopWidth: 0,
          borderBottomLeftRadius: size * 0.06,
          borderBottomRightRadius: size * 0.06,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.08,
          left: (size - ICON_STROKE) / 2,
          width: ICON_STROKE,
          height: size * 0.6,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.1,
          left: (size - head) / 2,
          width: head,
          height: head,
          borderColor: color,
          borderTopWidth: ICON_STROKE,
          borderLeftWidth: ICON_STROKE,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}
