import { SlidersHorizontal } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function SlidersIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={SlidersHorizontal} color={color} size={size} />;
}
