import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

/** Player (wireframe 3.2). `/watch/[seriesId]?episode=1` — For You's "Watch full series" lands here. */
export default function PlayerRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.player} showBack />;
}
