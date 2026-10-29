import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** A bell: rounded dome, a rim and a clapper (wireframe 6.1's Profile header, 5.3-K). */
export function BellIcon({ color, size = ICON_SIZE }: IconProps) {
  const domeWidth = size * 0.62;
  const domeHeight = size * 0.56;
  const rimWidth = size * 0.82;
  const clapper = size * 0.2;
  const top = size * 0.12;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center' }}>
      <View
        style={{
          marginTop: top,
          width: domeWidth,
          height: domeHeight,
          borderWidth: ICON_STROKE,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: domeWidth / 2,
          borderTopRightRadius: domeWidth / 2,
        }}
      />
      <View style={{ width: rimWidth, height: ICON_STROKE, borderRadius: ICON_STROKE, backgroundColor: color }} />
      <View
        style={{
          marginTop: ICON_STROKE / 2,
          width: clapper,
          height: clapper / 2,
          borderBottomLeftRadius: clapper / 2,
          borderBottomRightRadius: clapper / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
