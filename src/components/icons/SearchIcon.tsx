import { Search } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function SearchIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Search} color={color} size={size} />;
}
