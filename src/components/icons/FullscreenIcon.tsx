import { Maximize2 } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function FullscreenIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Maximize2} color={color} size={size} />;
}
