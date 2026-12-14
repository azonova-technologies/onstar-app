import { Clapperboard } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

/** For You tab — clapperboard reads as watch/feed better than a bare play triangle. */
export function PlayIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Clapperboard} color={color} size={size} />;
}
