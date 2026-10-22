import { View } from 'react-native';

import { APP_NAV_LAYOUT, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Coin: a ring with a short bar in the middle (wireframe coin pill). */
export function CoinIcon({ color, size = APP_NAV_LAYOUT.coinIconSize }: IconProps) {
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderColor: color,
        borderWidth: ICON_STROKE,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <View style={{ width: ICON_STROKE, height: size * 0.4, backgroundColor: color }} />
    </View>
  );
}
