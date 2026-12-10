import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { applyInert } from '@/components/InactiveTabGuard';
import { Wordmark } from '@/components/ui/Wordmark';
import { APP_NAV_LAYOUT, OVERLAY_COPY, OVERLAY_LAYOUT } from '@/constants/app-nav';
import { Colors, Spacing } from '@/constants/theme';
import { HomeScreen } from '@/features/home/HomeScreen';
import { PanelWidthContext, useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type OverlayPanelProps = {
  /** Names the panel and its close button ("Close For You"). */
  title: string;
  onClose: () => void;
  /** Off when the page already gives Esc its own meaning (Search: clear, then leave). */
  closeOnEscape?: boolean;
  children: ReactNode;
  /** Where Esc is heard; the document on web. Tests pass their own. */
  keyTarget?: KeyTarget | null;
};

type KeyTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

function defaultKeyTarget(): KeyTarget | null {
  return Platform.OS === 'web' && typeof document !== 'undefined' ? document : null;
}

/**
 * A sheet or dialog of the page is open (Episodes side panel, Unlock, a modal sheet): Esc must not
 * close the whole panel under it. Overlay panels themselves are dialogs too, so they don't count.
 */
function innerDialogOpen(): boolean {
  return typeof document !== 'undefined' && document.querySelector('[aria-modal="true"], [role="dialog"]:not([data-testid="overlay-panel"])') !== null;
}

/**
 * Desktop web (≥ 768 px): the page opens as a large rounded panel over a dimmed, inert Home, under
 * the top bar (ReelShort-style pop-up). Header: logo + name, close ×; Esc closes too. The URL stays
 * the page's own, so deep links and Back work. The page inside lays out to the panel's width
 * (`PanelWidthContext`). Phones get the page itself, unchanged.
 */
export function OverlayPanel({ title, onClose, closeOnEscape = true, children, keyTarget = defaultKeyTarget() }: OverlayPanelProps) {
  const { isWide } = useLayoutMetrics();
  const window = useWindowDimensions();
  const isFocused = useIsFocused();
  const [areaHeight, setAreaHeight] = useState(0);
  const backdropRef = useRef<View>(null);

  useEffect(() => {
    // Home behind is scenery: out of the focus order and the accessibility tree.
    applyInert(backdropRef.current as unknown as { inert?: boolean } | null, false);
  });

  useEffect(() => {
    // Hidden tabs stay mounted: only the panel on screen listens.
    if (!isWide || !closeOnEscape || !isFocused || !keyTarget) return;
    const onKey = (event: Event) => {
      if ((event as KeyboardEvent).key !== 'Escape' || event.defaultPrevented || innerDialogOpen()) return;
      onClose();
    };
    keyTarget.addEventListener('keydown', onKey);
    return () => keyTarget.removeEventListener('keydown', onKey);
  }, [isWide, closeOnEscape, isFocused, onClose, keyTarget]);

  if (!isWide) return <>{children}</>;

  const panelWidth = Math.min(window.width * OVERLAY_LAYOUT.widthFraction, OVERLAY_LAYOUT.maxWidth);
  const roomHeight = (areaHeight || window.height - APP_NAV_LAYOUT.topNavHeight) - OVERLAY_LAYOUT.margin * 2;
  const panelHeight = Math.min(window.height * OVERLAY_LAYOUT.heightFraction, roomHeight);
  const contentWidth = Math.min(panelWidth - Spacing.four * 2, OVERLAY_LAYOUT.contentMaxWidth);
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setAreaHeight(nativeEvent.layout.height);

  return (
    <View style={styles.root} onLayout={onLayout} testID="overlay-panel-root">
      <View ref={backdropRef} aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill} testID="overlay-backdrop">
        <HomeScreen backdrop />
      </View>
      <View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scrim]} />
      <View role="dialog" aria-label={title} testID="overlay-panel" style={[styles.panel, { width: panelWidth, height: panelHeight }]}>
        <View style={styles.header}>
          <Wordmark logo heading={false} size={APP_NAV_LAYOUT.brandFontSize - 3} />
          <Pressable
            role="button"
            aria-label={OVERLAY_COPY.close(title)}
            testID="overlay-close"
            onPress={onClose}
            style={(state: PressableInteractionState) => [styles.close, { opacity: pressableOpacity(state) }]}>
            <CloseIcon color={Colors.dark.text} size={20} />
          </Pressable>
        </View>
        <View style={styles.body}>
          <PanelWidthContext.Provider value={contentWidth}>{children}</PanelWidthContext.Provider>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  scrim: { backgroundColor: Colors.dark.overlayScrim },
  panel: {
    borderRadius: OVERLAY_LAYOUT.radius,
    overflow: 'hidden',
    backgroundColor: Colors.dark.backgroundElement,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    alignItems: 'center',
  },
  header: {
    alignSelf: 'stretch',
    height: OVERLAY_LAYOUT.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
  },
  close: {
    width: OVERLAY_LAYOUT.closeSize,
    height: OVERLAY_LAYOUT.closeSize,
    borderRadius: OVERLAY_LAYOUT.closeSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.backgroundSelected,
  },
  body: { flex: 1, alignSelf: 'stretch' },
});
