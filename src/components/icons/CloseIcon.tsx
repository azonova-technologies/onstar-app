import { X } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function CloseIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={X} color={color} size={size} />;
}
