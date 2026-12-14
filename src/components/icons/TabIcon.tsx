import { Bookmark, Clapperboard, Gift, Home, User, type LucideIcon } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { AppTabIcon, IconProps } from '@/types/app-nav';

type TabIconProps = IconProps & {
  name: AppTabIcon;
  /** Active tab uses a filled Lucide glyph. */
  active?: boolean;
};

const TAB_ICONS: Record<AppTabIcon, LucideIcon> = {
  home: Home,
  play: Clapperboard,
  bookmark: Bookmark,
  gift: Gift,
  person: User,
};

export function TabIcon({ name, active = false, ...iconProps }: TabIconProps) {
  return <LucideGlyph Icon={TAB_ICONS[name]} {...iconProps} filled={active} />;
}
