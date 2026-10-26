import { View } from 'react-native';

import { ICON_SIZE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Padlock: a rounded shackle over a solid-outlined body (locked episode keys, 3.1-D). */
export function LockIcon({ color, size = ICON_SIZE }: IconProps) {
  const stroke = Math.max(1, size * 0.11);
  const bodyWidth = size * 0.7;
  const bodyHeight = size * 0.48;
  const shackleWidth = size * 0.46;
  const shackleHeight = size * 0.46;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center' }}>
      <View
        style={{
          marginTop: size * 0.04,
          width: shackleWidth,
          height: shackleHeight,
          borderTopLeftRadius: shackleWidth / 2,
          borderTopRightRadius: shackleWidth / 2,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.04,
          width: bodyWidth,
          height: bodyHeight,
          borderRadius: size * 0.08,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
    </View>
  );
}
