import { Bookmark } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

export function BookmarkIcon({ color, size }: IconProps) {
  return <LucideGlyph Icon={Bookmark} color={color} size={size} />;
}
