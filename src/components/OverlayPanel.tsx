import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { applyInert } from '@/components/InactiveTabGuard';
import { APP_NAV_LAYOUT, OVERLAY_COPY, OVERLAY_LAYOUT, type OverlaySize } from '@/constants/app-nav';
import { Colors } from '@/constants/theme';
import { HomeScreen } from '@/features/home/HomeScreen';
import { PanelWidthContext, useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type OverlayPanelProps = {
  /** Names the panel and its close button ("Close For You"). */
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

/**
 * A sheet or dialog of the page is open (Episodes side panel, Unlock, a modal sheet): Esc must not
 * close the whole panel under it. Overlay panels themselves are dialogs too, so they don't count.
 */
function innerDialogOpen(): boolean {
  return typeof document !== 'undefined' && document.querySelector('[aria-modal="true"], [role="dialog"]:not([data-testid="overlay-panel"])') !== null;
}

/**
 * Desktop web (≥ 768 px): the page drops down from under the top bar as a rounded panel over a
 * dimmed, inert Home (like a search drop-down). No header of its own: the top bar stays the page's
 * chrome. Closes on Esc, a click on the dimmed Home, or its close button (shown on keyboard focus).
 * The URL stays the page's own, so deep links and Back work, and the page lays out to the panel's
 * width (`PanelWidthContext`). Notices size to their content; other pages fill the height.
 * Phones get the page itself, unchanged.
 */
export function OverlayPanel({ title, onClose, size, closeOnEscape = true, children, keyTarget = defaultKeyTarget() }: OverlayPanelProps) {
  const { isWide } = useLayoutMetrics();
  const window = useWindowDimensions();
  const isFocused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const [areaHeight, setAreaHeight] = useState(0);
  const [closeFocused, setCloseFocused] = useState(false);
  const backdropRef = useRef<View>(null);
  const shown = useSharedValue(0);

  useEffect(() => {
    // Home behind is scenery: out of the focus order and the accessibility tree.
    applyInert(backdropRef.current as unknown as { inert?: boolean } | null, false);
  });

  useEffect(() => {
    // Hidden tabs stay mounted: replay the drop-in each time this panel comes on screen.
    if (!isFocused) return;
    shown.value = 0;
    shown.value = withTiming(1, { duration: OVERLAY_LAYOUT.enterMs, easing: Easing.out(Easing.cubic) });
  }, [isFocused, shown]);

  // Reduced motion (or not known yet): fade only, no movement.
  const offset = reducedMotion === false ? OVERLAY_LAYOUT.enterOffset : 0;
  const enter = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (shown.value - 1) * offset }],
  }));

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

  const panelWidth = Math.min(window.width - OVERLAY_LAYOUT.edge * 2, OVERLAY_LAYOUT.width[size]);
  const room = (areaHeight || window.height - APP_NAV_LAYOUT.topNavHeight) - OVERLAY_LAYOUT.top - OVERLAY_LAYOUT.bottom;
  const fitsContent = size === 'notice';
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setAreaHeight(nativeEvent.layout.height);

  return (
    <View style={styles.root} onLayout={onLayout} testID="overlay-panel-root">
      <View ref={backdropRef} aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill} testID="overlay-backdrop">
        <HomeScreen backdrop />
      </View>
      {/* A click outside the panel closes it, as a drop-down does. Mouse only: keyboard has Esc and the close button. */}
      <Pressable aria-hidden focusable={false} tabIndex={-1} onPress={onClose} testID="overlay-scrim" style={[StyleSheet.absoluteFill, styles.scrim]} />
      <Animated.View
        role="dialog"
        aria-label={title}
        testID="overlay-panel"
        style={[styles.panel, { width: panelWidth }, fitsContent ? { maxHeight: room } : { height: room }, enter]}>
        <Pressable
          role="button"
          aria-label={OVERLAY_COPY.close(title)}
          testID="overlay-close"
          onPress={onClose}
          // First in the panel's Tab order; drawn above the page.
          onFocus={() => setCloseFocused(true)}
          onBlur={() => setCloseFocused(false)}
          // Hidden, and click-through, until it has keyboard focus: mouse users click outside instead, and
          // the page's own top-right control (My List's Edit) stays clickable.
          style={[styles.close, closeFocused ? null : styles.closeHidden]}>
          <CloseIcon color={Colors.dark.text} size={20} />
        </Pressable>
        <PanelWidthContext.Provider value={panelWidth}>{children}</PanelWidthContext.Provider>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', alignItems: 'center', paddingTop: OVERLAY_LAYOUT.top },
  scrim: { backgroundColor: Colors.dark.overlayScrim },
  panel: {
    borderRadius: OVERLAY_LAYOUT.radius,
    overflow: 'hidden',
    backgroundColor: Colors.dark.background,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  close: {
    position: 'absolute',
    top: OVERLAY_LAYOUT.top,
    right: OVERLAY_LAYOUT.top,
    width: OVERLAY_LAYOUT.closeSize,
    height: OVERLAY_LAYOUT.closeSize,
    borderRadius: OVERLAY_LAYOUT.closeSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.backgroundSelected,
    zIndex: 1,
  },
  closeHidden: { opacity: 0, pointerEvents: 'none' },
});
