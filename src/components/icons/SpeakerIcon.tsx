import { View } from 'react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

type SpeakerIconProps = IconProps & { muted: boolean };

/** Speaker cone; a sound arc when on, a cross when muted. */
export function SpeakerIcon({ color, size = ICON_SIZE, muted }: SpeakerIconProps) {
  const cone = size * 0.26;
  const arc = size * 0.42;
  const cross = size * 0.3;
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: size * 0.1,
          top: (size - size * 0.3) / 2,
          width: size * 0.16,
          height: size * 0.3,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.18,
          top: (size - cone * 2) / 2,
          width: 0,
          height: 0,
          borderTopWidth: cone,
          borderBottomWidth: cone,
          borderRightWidth: cone,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderRightColor: color,
        }}
      />
      {muted ? (
        [45, -45].map((angle) => (
          <View
            key={angle}
            style={{
              position: 'absolute',
              left: size * 0.6,
              top: (size - ICON_STROKE) / 2,
              width: cross,
              height: ICON_STROKE,
              backgroundColor: color,
              transform: [{ rotate: `${angle}deg` }],
            }}
          />
        ))
      ) : (
        <View
          style={{
            position: 'absolute',
            left: size * 0.38,
            top: (size - arc) / 2,
            width: arc,
            height: arc,
            borderRadius: arc / 2,
            borderColor: 'transparent',
            borderRightColor: color,
            borderWidth: ICON_STROKE,
          }}
        />
      )}
    </View>
  );
}
