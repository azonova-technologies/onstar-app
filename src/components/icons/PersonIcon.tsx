import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Round head over rounded shoulders. */
export function PersonIcon({ color, size = ICON_SIZE }: IconProps) {
  const head = size * 0.38;
  const shoulders = size * 0.72;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center' }}>
      <View
        style={{
          marginTop: size * 0.08,
          width: head,
          height: head,
          borderRadius: head / 2,
          borderColor: color,
          borderWidth: ICON_STROKE,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.08,
          width: shoulders,
          height: size * 0.34,
          borderTopLeftRadius: shoulders / 2,
          borderTopRightRadius: shoulders / 2,
          borderColor: color,
          borderWidth: ICON_STROKE,
          borderBottomWidth: 0,
        }}
      />
    </View>
  );
}
