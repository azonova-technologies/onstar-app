import { Share2 } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function ShareIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Share2} color={color} size={size} />;
}
