import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** A ring with two hands at ten past (History's empty state, 5.2-H). */
export function ClockIcon({ color, size = ICON_SIZE }: IconProps) {
  const ring = size * 0.84;
  const hand = { position: 'absolute' as const, width: ICON_STROKE, borderRadius: ICON_STROKE, backgroundColor: color };
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: ring, height: ring, borderRadius: ring / 2, borderWidth: ICON_STROKE, borderColor: color }} />
      {/* Minute hand: straight up from the centre. */}
      <View style={[hand, { height: ring * 0.32, top: size / 2 - ring * 0.32, left: size / 2 - ICON_STROKE / 2 }]} />
      {/* Hour hand: towards three o'clock. */}
      <View
        style={[
          hand,
          { width: ring * 0.24, height: ICON_STROKE, top: size / 2 - ICON_STROKE / 2, left: size / 2 - ICON_STROKE / 2 },
        ]}
      />
    </View>
  );
}
