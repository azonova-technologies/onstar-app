import { View } from 'react-native';

import { ICON_SIZE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/**
 * Solid heart: a square turned 45° with a circle on each upper edge.
 * Square side `a` = 0.527 × size, so the heart is ~0.9 × size wide and ~0.82 × size tall.
 */
export function HeartIcon({ color, size = ICON_SIZE }: IconProps) {
  const side = size * 0.527;
  const offset = side / (2 * Math.SQRT2);
  const centerX = size / 2;
  const centerY = size * 0.538;
  const lobe = { position: 'absolute' as const, width: side, height: side, borderRadius: side / 2, backgroundColor: color };

  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: centerX - side / 2,
          top: centerY - side / 2,
          width: side,
          height: side,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View style={[lobe, { left: centerX - offset - side / 2, top: centerY - offset - side / 2 }]} />
      <View style={[lobe, { left: centerX + offset - side / 2, top: centerY - offset - side / 2 }]} />
    </View>
  );
}
