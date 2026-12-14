import { Gift } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function GiftIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Gift} color={color} size={size} />;
}
