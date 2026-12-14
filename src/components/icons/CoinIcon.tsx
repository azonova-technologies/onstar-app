import { Coins } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function CoinIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Coins} color={color} size={size} />;
}
