import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

/** The crown in the Home header: Subscription, coming soon. */
export default function SubscriptionRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.subscription} showBack />;
}
