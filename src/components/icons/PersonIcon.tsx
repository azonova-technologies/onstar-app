import { User } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function PersonIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={User} color={color} size={size} />;
}
