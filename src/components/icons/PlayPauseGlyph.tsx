import { Pause, Play } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

type PlayPauseGlyphProps = IconProps & { kind: 'play' | 'pause' };

/** Solid play / pause for video controls. */
export function PlayPauseGlyph({ color, size, kind }: PlayPauseGlyphProps) {
  return <LucideGlyph Icon={kind === 'pause' ? Pause : Play} color={color} size={size} filled={kind === 'play'} />;
}
