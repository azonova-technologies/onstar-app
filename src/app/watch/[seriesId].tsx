import { Redirect, useLocalSearchParams } from 'expo-router';

import { playerHref } from '@/constants/routes';

/** The 2.2 placeholder Player lived here; old `/watch/[seriesId]?episode=N` links now open `/player/[id]?ep=N` (3.1-U). */
export default function WatchRedirect() {
  const { seriesId, episode } = useLocalSearchParams<{ seriesId?: string; episode?: string }>();
  const parsed = Number(episode);
  return <Redirect href={playerHref(seriesId ?? '', Number.isInteger(parsed) && parsed > 0 ? parsed : 1)} />;
}
