import { OverlayPanel } from '@/components/OverlayPanel';
import { APP_NAV_COPY } from '@/constants/app-nav';
import { MyListScreen } from '@/features/my-list/MyListScreen';
import { useCloseOverlay } from '@/hooks/use-close-overlay';

/** Desktop: a panel over Home; close returns to the previous page. Phones: the tab itself. */
export default function MyListRoute() {
  const close = useCloseOverlay();
  return (
    <OverlayPanel title={APP_NAV_COPY.myList} onClose={close} size="myList" anchor="my-list">
      <MyListScreen />
    </OverlayPanel>
  );
}
