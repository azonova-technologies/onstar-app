import { OverlayPanel } from '@/components/OverlayPanel';
import { APP_NAV_COPY } from '@/constants/app-nav';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { useCloseOverlay } from '@/hooks/use-close-overlay';

/** Desktop: a panel over Home; close returns to the previous page. Phones: the tab itself. */
export default function ProfileRoute() {
  const close = useCloseOverlay();
  return (
    <OverlayPanel title={APP_NAV_COPY.profile} onClose={close} size="profile" anchor="profile">
      <ProfileScreen />
    </OverlayPanel>
  );
}
