import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Three rows with a bullet each (wireframe 2.2 Episodes). */
export function ListIcon({ color, size = ICON_SIZE }: IconProps) {
  const dot = ICON_STROKE * 1.5;
  return (
    <View
      aria-hidden
      style={{ width: size, height: size, justifyContent: 'center', gap: size * 0.18, paddingHorizontal: size * 0.12 }}>
      {[0, 1, 2].map((row) => (
        <View key={row} style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.1 }}>
          <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color }} />
          <View style={{ flex: 1, height: ICON_STROKE, backgroundColor: color }} />
        </View>
      ))}
    </View>
  );
}
