import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { OverlayPanel } from '@/components/OverlayPanel';
import type { OverlaySize } from '@/constants/app-nav';
import { Colors } from '@/constants/theme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import type { TopNavId } from '@/types/app-nav';

type PagePanelProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Default: Profile's size, for the pages opened from Profile. */
  size?: OverlaySize;
  /** The top-bar link shown as current. Default: Profile. */
  activeNav?: TopNavId | null;
};

/**
 * Desktop: a page that isn't a top-bar tab drops down in a panel under the top bar, like the tabs
 * (Profile's sub-pages at Profile's size; Genre and "View all" at Categories'). Phones: the page as it is.
 */
export function PagePanel({ title, onClose, children, size = 'profile', activeNav = 'profile' }: PagePanelProps) {
  const { isWide } = useLayoutMetrics();
  if (!isWide) return children;
  return (
    <WidePanel title={title} onClose={onClose} size={size} activeNav={activeNav}>
      {children}
    </WidePanel>
  );
}

function WidePanel({ title, onClose, children, size, activeNav }: PagePanelProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.frame}>
      <AppTopNav active={activeNav ?? null} topInset={insets.top} />
      <OverlayPanel title={title} onClose={onClose} size={size ?? 'profile'} anchor={activeNav ?? undefined}>
        {children}
      </OverlayPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: Colors.dark.background },
});
