import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

export default function SignInRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.signIn} />;
}
