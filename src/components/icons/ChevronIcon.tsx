import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

type ChevronIconProps = IconProps & { direction: 'up' | 'down' };

/** Two strokes of a square's corner, turned to point up or down. */
export function ChevronIcon({ color, size = ICON_SIZE, direction }: ChevronIconProps) {
  const arm = size * 0.42;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: arm,
          height: arm,
          marginTop: direction === 'up' ? arm * 0.45 : -arm * 0.45,
          borderColor: color,
          borderTopWidth: ICON_STROKE,
          borderLeftWidth: ICON_STROKE,
          transform: [{ rotate: direction === 'up' ? '45deg' : '225deg' }],
        }}
      />
    </View>
  );
}
