import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { APP_NAV_LAYOUT } from '@/constants/app-nav';
import { Colors, Spacing } from '@/constants/theme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import type { TopNavId } from '@/types/app-nav';

type PagePanelProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Kept for call-site compatibility; full pages no longer size to an overlay. */
  size?: string;
  /** The top-bar link shown as current. Default: Profile. */
  activeNav?: TopNavId | null;
};

/**
 * Desktop: full page under the top bar (no popup / no Home remount).
 * Phones: the page as it is.
 */
export function PagePanel({ title: _title, onClose: _onClose, children, activeNav = 'profile' }: PagePanelProps) {
  const { isWide } = useLayoutMetrics();
  if (!isWide) return <>{children}</>;
  return <WidePage activeNav={activeNav}>{children}</WidePage>;
}

function WidePage({ children, activeNav }: { children: ReactNode; activeNav: TopNavId | null }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.frame}>
      <AppTopNav active={activeNav} topInset={insets.top} />
      <View style={[styles.body, { paddingTop: Math.max(insets.top, Spacing.two) + APP_NAV_LAYOUT.topNavHeight }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: Colors.dark.background },
  body: { flex: 1 },
});
