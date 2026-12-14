import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

type ChevronDirection = 'up' | 'down' | 'left' | 'right';

type ChevronIconProps = IconProps & { direction: ChevronDirection };

const MAP = {
  up: ChevronUp,
  down: ChevronDown,
  left: ChevronLeft,
  right: ChevronRight,
} as const;

export function ChevronIcon({ color, size, direction }: ChevronIconProps) {
  return <LucideGlyph Icon={MAP[direction]} color={color} size={size} />;
}
