import { Clock } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function ClockIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Clock} color={color} size={size} />;
}
