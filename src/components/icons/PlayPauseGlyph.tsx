import { View } from 'react-native';

import { ICON_SIZE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

type PlayPauseGlyphProps = IconProps & { kind: 'play' | 'pause' };

/** Solid play triangle or two pause bars, with no frame (video controls). */
export function PlayPauseGlyph({ color, size = ICON_SIZE, kind }: PlayPauseGlyphProps) {
  if (kind === 'pause') {
    const bar = { width: size * 0.22, height: size * 0.68, borderRadius: size * 0.04, backgroundColor: color };
    return (
      <View aria-hidden style={{ width: size, height: size, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: size * 0.16 }}>
        <View style={bar} />
        <View style={bar} />
      </View>
    );
  }
  const half = size * 0.36;
  return (
    <View aria-hidden style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 0,
          height: 0,
          marginLeft: size * 0.12,
          borderTopWidth: half,
          borderBottomWidth: half,
          borderLeftWidth: half * 1.6,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderLeftColor: color,
        }}
      />
    </View>
  );
}
