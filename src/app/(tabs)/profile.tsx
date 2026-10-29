import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';
import { NotificationBell } from '@/features/notifications/NotificationBell';

/** Placeholder until 6.1; it already carries the notifications bell so 5.3 is reachable (5.3-L). */
export default function ProfileRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.profile} headerAction={<NotificationBell />} />;
}
