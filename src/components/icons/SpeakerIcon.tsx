import { Volume2, VolumeX } from 'lucide-react-native';

import { LucideGlyph } from '@/components/icons/lucide-icon';
import type { IconProps } from '@/types/app-nav';

type SpeakerIconProps = IconProps & { muted?: boolean };

export function SpeakerIcon({ color, size, muted = false }: SpeakerIconProps) {
  return <LucideGlyph Icon={muted ? VolumeX : Volume2} color={color} size={size} />;
}
