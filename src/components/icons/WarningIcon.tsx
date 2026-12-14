import { TriangleAlert } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

type WarningIconProps = IconProps & {
  /** Legacy cut-out colour; Lucide uses a solid glyph so this is ignored. */
  markColor?: string;
};

export function WarningIcon({ color, size }: WarningIconProps) {
  return <LucideGlyph Icon={TriangleAlert} color={color} size={size} />;
}
