import { Bell } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function BellIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Bell} color={color} size={size} />;
}
