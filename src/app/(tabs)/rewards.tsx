import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

/** Full tab page (desktop + phone) — no overlay popup. */
export default function RewardsRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.rewards} />;
}
