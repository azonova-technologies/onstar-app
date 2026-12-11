import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { applyInert } from '@/components/InactiveTabGuard';
import { APP_NAV_LAYOUT, OVERLAY_COPY, OVERLAY_LAYOUT, type OverlaySize } from '@/constants/app-nav';
import { Colors } from '@/constants/theme';
import { HomeScreen } from '@/features/home/HomeScreen';
import { PanelWidthContext, useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type OverlayPanelProps = {
  /** Names the panel's region for screen readers ("For You"). */
  title: string;
  onClose: () => void;
  /** Width preset for the page inside (see `OVERLAY_LAYOUT.width`). */
  size: OverlaySize;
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

/** A sheet or dialog of the page is open (Episodes side panel, Unlock, a modal sheet): Esc closes that first, not the panel. */
function innerDialogOpen(): boolean {
  return typeof document !== 'undefined' && document.querySelector('[aria-modal="true"], [role="dialog"]') !== null;
}

/**
 * Desktop web (≥ 768 px): the page drops down from under the top bar as a rounded panel over a
 * dimmed, inert Home (like a search drop-down). No header of its own: the top bar stays the page's
 * chrome and stays usable, so the panel is a labelled region, not a modal dialog. Closes with the ×
 * just outside its top-right corner (outside, so it never covers a page's own top-right control:
 * My List's Edit, Profile's bell), Esc, or a click on the dimmed Home; the top-bar links still work. The URL stays the page's own, so deep
 * links and Back work, and the page lays out to the panel's width (`PanelWidthContext`). Notices
 * size to their content; other pages fill the height. Phones get the page itself, unchanged.
 */
export function OverlayPanel({ title, onClose, size, closeOnEscape = true, children, keyTarget = defaultKeyTarget() }: OverlayPanelProps) {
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

  // Room for the × on the right, mirrored on the left so the panel stays centred.
  const sideRoom = OVERLAY_LAYOUT.edge + OVERLAY_LAYOUT.closeSize + OVERLAY_LAYOUT.closeGap;
  const panelWidth = Math.min(window.width - sideRoom * 2, OVERLAY_LAYOUT.width[size]);
  const room = (areaHeight || window.height - APP_NAV_LAYOUT.topNavHeight) - OVERLAY_LAYOUT.top - OVERLAY_LAYOUT.bottom;
  const fitsContent = size === 'notice';
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setAreaHeight(nativeEvent.layout.height);

  return (
    <View style={styles.root} onLayout={onLayout} testID="overlay-panel-root">
      <View ref={backdropRef} aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill} testID="overlay-backdrop">
        <HomeScreen backdrop />
      </View>
      {/* A click outside the panel closes it, as a drop-down does. Mouse only: keyboard has the × and Esc. */}
      <Pressable aria-hidden focusable={false} tabIndex={-1} onPress={onClose} testID="overlay-scrim" style={[StyleSheet.absoluteFill, styles.scrim]} />
      <View
        role="region"
        aria-label={title}
        testID="overlay-panel"
        style={[styles.panel, { width: panelWidth }, fitsContent ? { maxHeight: room } : { height: room }]}>
        <PanelWidthContext.Provider value={panelWidth}>{children}</PanelWidthContext.Provider>
      </View>
      <Pressable
        role="button"
        aria-label={OVERLAY_COPY.close(title)}
        testID="overlay-close"
        onPress={onClose}
        style={(state: PressableInteractionState) => [
          styles.close,
          { left: (window.width + panelWidth) / 2 + OVERLAY_LAYOUT.closeGap, opacity: pressableOpacity(state) },
          state.hovered ? styles.closeHover : null,
        ]}>
        <CloseIcon color={Colors.dark.text} size={22} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', alignItems: 'center', paddingTop: OVERLAY_LAYOUT.top },
  scrim: { backgroundColor: Colors.dark.overlayScrim },
  close: {
    position: 'absolute',
    top: OVERLAY_LAYOUT.top,
    width: OVERLAY_LAYOUT.closeSize,
    height: OVERLAY_LAYOUT.closeSize,
    borderRadius: OVERLAY_LAYOUT.closeSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.backgroundElement,
    borderWidth: 1,
    borderColor: Colors.dark.borderStrong,
  },
  closeHover: { backgroundColor: Colors.dark.backgroundSelected },
  panel: {
    borderRadius: OVERLAY_LAYOUT.radius,
    overflow: 'hidden',
    backgroundColor: Colors.dark.background,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
});
