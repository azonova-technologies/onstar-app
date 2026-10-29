import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';
import { ROUTES } from '@/constants/routes';

/** Stub opened from Profile (6.1-D); its feature fills it in later. */
export default function EditProfileRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.editProfile} showBack backFallback={ROUTES.profile} />;
}
