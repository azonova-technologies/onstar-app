import { Clapperboard, Eye, Heart, Landmark, Laugh, Siren, Sparkles, Swords, Users, type LucideIcon } from 'lucide-react-native';

const ICONS: Record<string, LucideIcon> = {
  romance: Heart,
  revenge: Swords,
  family: Users,
  thriller: Eye,
  fantasy: Sparkles,
  comedy: Laugh,
  crime: Siren,
  historical: Landmark,
};

/** One Lucide icon per well-known genre; any other catalogue genre gets the clapperboard. */
export function GenreIcon({ id, size = 20, color }: { id: string; size?: number; color: string }) {
  const Icon = ICONS[id] ?? Clapperboard;
  return <Icon size={size} color={color} aria-hidden />;
}
