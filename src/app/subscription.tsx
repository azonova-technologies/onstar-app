import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { OverlayPanel } from '@/components/OverlayPanel';
import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';
import { Colors } from '@/constants/theme';
import { useCloseOverlay } from '@/hooks/use-close-overlay';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';

/** The crown (VIP): Subscription, coming soon. Desktop: a panel over Home like the top-bar pages. Phones: its own screen. */
export default function SubscriptionRoute() {
  const { isWide } = useLayoutMetrics();
  const insets = useSafeAreaInsets();
  const close = useCloseOverlay();
  if (!isWide) return <PendingFeatureScreen {...PENDING_FEATURE_COPY.subscription} showBack />;
  return (
    <View style={styles.frame}>
      <AppTopNav active={null} topInset={insets.top} />
      <OverlayPanel title={PENDING_FEATURE_COPY.subscription.title} onClose={close} size="notice" anchor="vip">
        <PendingFeatureScreen {...PENDING_FEATURE_COPY.subscription} />
      </OverlayPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: Colors.dark.background },
});
