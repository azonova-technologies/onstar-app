import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { OverlayPanel } from '@/components/OverlayPanel';
import { Colors } from '@/constants/theme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';

type ProfileSubpagePanelProps = { title: string; onClose: () => void; children: ReactNode };

/**
 * Desktop: a page opened from Profile (Settings, Notifications, Feedback, Language) drops down in a
 * panel the size of Profile's, so drilling in keeps the same frame. Phones: the page as it is.
 */
export function ProfileSubpagePanel({ title, onClose, children }: ProfileSubpagePanelProps) {
  const { isWide } = useLayoutMetrics();
  if (!isWide) return children;
  return (
    <WidePanel title={title} onClose={onClose}>
      {children}
    </WidePanel>
  );
}

function WidePanel({ title, onClose, children }: ProfileSubpagePanelProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.frame}>
      <AppTopNav active="profile" topInset={insets.top} />
      <OverlayPanel title={title} onClose={onClose} size="profile">
        {children}
      </OverlayPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: Colors.dark.background },
});
