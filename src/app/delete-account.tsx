import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';
import { ROUTES } from '@/constants/routes';

/** Stub opened from Settings (6.2-K); 6.5 Delete account fills it in. */
export default function DeleteAccountRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.deleteAccount} showBack backFallback={ROUTES.settings} />;
}
