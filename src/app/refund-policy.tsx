import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

export default function RefundPolicyRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.refundPolicy} showBack />;
}
