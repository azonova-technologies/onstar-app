import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

export default function ContactRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.contact} showBack />;
}
