import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { APP_NAV_LAYOUT } from '@/constants/app-nav';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';
import { Colors, Spacing } from '@/constants/theme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';

/** VIP / Subscription — full page on desktop and phone. */
export default function SubscriptionRoute() {
  const { isWide } = useLayoutMetrics();
  const insets = useSafeAreaInsets();
  if (!isWide) return <PendingFeatureScreen {...PENDING_FEATURE_COPY.subscription} showBack />;
  return (
    <View style={styles.frame}>
      <AppTopNav active={null} topInset={insets.top} />
      <View style={[styles.body, { paddingTop: Math.max(insets.top, Spacing.two) + APP_NAV_LAYOUT.topNavHeight }]}>
        <PendingFeatureScreen {...PENDING_FEATURE_COPY.subscription} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: Colors.dark.background },
  body: { flex: 1 },
});
