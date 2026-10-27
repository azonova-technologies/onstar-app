import { sampleSeriesIds } from '@/features/series/series-detail';
import { PlayerScreen } from '@/features/player/PlayerScreen';

/** Static web: one page per sample series, so a direct load or refresh of `/player/[id]` works (3.1-S). */
export function generateStaticParams(): Record<string, string>[] {
  return sampleSeriesIds().map((id) => ({ id }));
}

/** Phone Player `/player/[id]?ep=12` (3.1-J). Swipe, side actions and Up next come with 3.2. */
export default function PlayerRoute() {
  return <PlayerScreen />;
}
