import type { LucideIcon } from 'lucide-react-native';

import { ICON_SIZE, ICON_STROKE } from '@/constants/app-nav';
import type { IconProps } from '@/types/app-nav';

type LucideIconProps = IconProps & {
  Icon: LucideIcon;
  /** Filled glyph (active tab / liked). */
  filled?: boolean;
};

/** Shared Lucide renderer — one stroke language across iOS, Android, and web. */
export function LucideGlyph({ Icon, color, size = ICON_SIZE, filled = false }: LucideIconProps) {
  return <Icon size={size} color={color} strokeWidth={ICON_STROKE} fill={filled ? color : 'none'} aria-hidden />;
}
