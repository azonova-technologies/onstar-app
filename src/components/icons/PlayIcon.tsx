import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Rounded frame with a play triangle (border-triangle trick). */
export function PlayIcon({ color, size = ICON_SIZE }: IconProps) {
  const half = size * 0.17;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.72,
          height: size * 0.86,
          borderRadius: size * 0.14,
          borderWidth: ICON_STROKE,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <View
          style={{
            width: 0,
            height: 0,
            marginLeft: half * 0.4,
            borderTopWidth: half,
            borderBottomWidth: half,
            borderLeftWidth: half * 1.6,
            borderTopColor: 'transparent',
            borderBottomColor: 'transparent',
            borderLeftColor: color,
          }}
        />
      </View>
    </View>
  );
}
