import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** "×": two bars crossed at 45°. */
export function CloseIcon({ color, size = ICON_SIZE }: IconProps) {
  const bar = {
    position: 'absolute' as const,
    width: size * 0.9,
    height: ICON_STROKE,
    borderRadius: ICON_STROKE,
    backgroundColor: color,
  };
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}
