import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { Colors } from '@/constants/theme';
import { PanelWidthContext, useLayoutMetrics } from '@/hooks/use-layout-metrics';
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
  const { contentWidth } = useLayoutMetrics();
  return (
    <View style={styles.frame}>
      {/* Static nav sits in flow, so the body starts directly under it — no offset compensation. */}
      <AppTopNav active={activeNav} topInset={insets.top} />
      {/* Mark the body as a panel (same contract as OverlayPanel) so pages use their desktop
          panel layout; the width is the window's content column, so page geometry is unchanged. */}
      <PanelWidthContext.Provider value={contentWidth}>
        <View style={styles.body}>{children}</View>
      </PanelWidthContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: Colors.dark.background },
  body: { flex: 1 },
});
