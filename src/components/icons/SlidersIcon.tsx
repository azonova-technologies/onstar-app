import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

/** Where each knob sits, as a share of the track (wireframe 6.1's settings icon). */
const KNOBS = [0.3, 0.62, 0.42] as const;

/** Three vertical sliders with a knob on each (wireframe 6.1 header, opens Settings). */
export function SlidersIcon({ color, size = ICON_SIZE }: IconProps) {
  const track = size * 0.8;
  const knob = size * 0.3;
  return (
    <View
      aria-hidden
      style={{ width: size, height: size, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' }}>
      {KNOBS.map((position, index) => (
        <View key={index} style={{ width: knob, height: track, alignItems: 'center' }}>
          <View style={{ width: ICON_STROKE, height: track, borderRadius: ICON_STROKE, backgroundColor: color }} />
          <View
            style={{
              position: 'absolute',
              top: track * position - ICON_STROKE / 2,
              width: knob,
              height: ICON_STROKE,
              borderRadius: ICON_STROKE,
              backgroundColor: color,
            }}
          />
        </View>
      ))}
    </View>
  );
}
