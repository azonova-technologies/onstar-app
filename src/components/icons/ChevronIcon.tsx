import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

type ChevronDirection = 'up' | 'down' | 'left' | 'right';

type ChevronIconProps = IconProps & { direction: ChevronDirection };

const ROTATION: Record<ChevronDirection, string> = { up: '45deg', right: '135deg', down: '225deg', left: '-45deg' };

/** Two strokes of a square's corner, turned to point up, down or right (Profile rows, 6.1). */
export function ChevronIcon({ color, size = ICON_SIZE, direction }: ChevronIconProps) {
  const arm = size * 0.42;
  // Pull the corner back towards the middle so the drawn point is centred in the box.
  const offset = arm * 0.45;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: arm,
          height: arm,
          marginTop: direction === 'up' ? offset : direction === 'down' ? -offset : 0,
          marginLeft: direction === 'right' ? -offset : direction === 'left' ? offset : 0,
          borderColor: color,
          borderTopWidth: ICON_STROKE,
          borderLeftWidth: ICON_STROKE,
          transform: [{ rotate: ROTATION[direction] }],
        }}
      />
    </View>
  );
}
