import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

const CORNERS = [
  { top: 0, left: 0, borderTopWidth: 1, borderLeftWidth: 1 },
  { top: 0, right: 0, borderTopWidth: 1, borderRightWidth: 1 },
  { bottom: 0, left: 0, borderBottomWidth: 1, borderLeftWidth: 1 },
  { bottom: 0, right: 0, borderBottomWidth: 1, borderRightWidth: 1 },
] as const;

/** Four corner brackets (player full-screen button). */
export function FullscreenIcon({ color, size = ICON_SIZE }: IconProps) {
  const box = size * 0.7;
  const arm = box * 0.34;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: box, height: box }}>
        {CORNERS.map((corner, index) => {
          const { borderTopWidth = 0, borderLeftWidth = 0, borderRightWidth = 0, borderBottomWidth = 0, ...place } =
            corner as typeof corner & Record<string, number>;
          return (
            <View
              key={index}
              style={{
                position: 'absolute',
                ...place,
                width: arm,
                height: arm,
                borderColor: color,
                borderTopWidth: borderTopWidth * ICON_STROKE,
                borderLeftWidth: borderLeftWidth * ICON_STROKE,
                borderRightWidth: borderRightWidth * ICON_STROKE,
                borderBottomWidth: borderBottomWidth * ICON_STROKE,
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
