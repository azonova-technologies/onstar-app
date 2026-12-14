import { Heart } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function HeartIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Heart} color={color} size={size} filled />;
}
