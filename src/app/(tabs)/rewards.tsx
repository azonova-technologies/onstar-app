import { OverlayPanel } from '@/components/OverlayPanel';
import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';
import { useCloseOverlay } from '@/hooks/use-close-overlay';

/** Desktop: a panel over Home like the other top-bar pages; Esc or × returns. Phones: the tab itself. */
export default function RewardsRoute() {
  const close = useCloseOverlay();
  return (
    <OverlayPanel title={PENDING_FEATURE_COPY.rewards.title} onClose={close} size="notice" anchor="rewards">
      <PendingFeatureScreen {...PENDING_FEATURE_COPY.rewards} />
    </OverlayPanel>
  );
}
