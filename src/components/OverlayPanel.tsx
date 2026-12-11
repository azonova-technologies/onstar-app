import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { applyInert } from '@/components/InactiveTabGuard';
import { APP_NAV_LAYOUT, OVERLAY_LAYOUT, type OverlaySize } from '@/constants/app-nav';
import { Colors } from '@/constants/theme';
import { HomeScreen } from '@/features/home/HomeScreen';
import { PanelWidthContext, useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useNavChrome, type NavAnchor } from '@/store/nav-chrome';

type OverlayPanelProps = {
  /** Names the panel's region for screen readers ("For You"). */
  title: string;
  onClose: () => void;
  /** Width preset for the page inside (see `OVERLAY_LAYOUT.width`). */
  size: OverlaySize;
  /** The top-bar item it drops down under (its link, Search, VIP or the avatar). Without one it centres. */
  anchor?: NavAnchor;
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
 * chrome and stays usable, so the panel is a labelled region, not a modal dialog. No × (by request):
 * it closes with Esc or a click on the dimmed Home, and the top-bar links still work. The URL stays the page's own, so deep
 * links and Back work, and the page lays out to the panel's width (`PanelWidthContext`). It sits
 * centred under its top-bar item (kept inside the window) with a pointer aimed at it, and is only as
 * tall as its page, so no empty band shows below. Phones get
 * the page itself, unchanged.
 */
export function OverlayPanel({ title, onClose, size, anchor, closeOnEscape = true, children, keyTarget = defaultKeyTarget() }: OverlayPanelProps) {
  const { isWide } = useLayoutMetrics();
  const window = useWindowDimensions();
  const isFocused = useIsFocused();
  const [areaHeight, setAreaHeight] = useState(0);
  const anchorBox = useNavChrome((state) => (anchor ? state.anchors[anchor] : undefined));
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

  const width = Math.min(window.width - OVERLAY_LAYOUT.edge * 2, OVERLAY_LAYOUT.width[size]);
  const room = (areaHeight || window.height - APP_NAV_LAYOUT.topNavHeight) - OVERLAY_LAYOUT.top - OVERLAY_LAYOUT.bottom;
  const centre = anchorBox ? anchorBox.x + anchorBox.width / 2 : window.width / 2;
  const left = clamp(centre - width / 2, OVERLAY_LAYOUT.edge, window.width - OVERLAY_LAYOUT.edge - width);
  const caretLeft = clamp(centre - OVERLAY_LAYOUT.caret / 2, left + OVERLAY_LAYOUT.radius, left + width - OVERLAY_LAYOUT.radius - OVERLAY_LAYOUT.caret);
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setAreaHeight(nativeEvent.layout.height);

  return (
    <View style={styles.root} onLayout={onLayout} testID="overlay-panel-root">
      <View ref={backdropRef} aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill} testID="overlay-backdrop">
        <HomeScreen backdrop />
      </View>
      {/* A click outside the panel closes it, as a drop-down does. Mouse only: keyboard has Esc and the top bar. */}
      <Pressable aria-hidden focusable={false} tabIndex={-1} onPress={onClose} testID="overlay-scrim" style={[StyleSheet.absoluteFill, styles.scrim]} />
      {/* The pointer at the item hangs off this frame, so it stays on the panel's real edge. */}
      <View style={{ marginLeft: left }} testID="overlay-frame">
        <View
          role="region"
          aria-label={title}
          testID="overlay-panel"
          style={[styles.panel, { width, maxHeight: room }]}>
          <PanelWidthContext.Provider value={width}>{children}</PanelWidthContext.Provider>
        </View>
        {anchorBox ? <View aria-hidden pointerEvents="none" testID="overlay-caret" style={[styles.caret, { left: caretLeft - left }]} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', alignItems: 'flex-start', paddingTop: OVERLAY_LAYOUT.top },
  scrim: { backgroundColor: Colors.dark.overlayScrim },
  // A square turned 45°, its top two edges bordered like the panel: reads as the panel's own point.
  caret: {
    position: 'absolute',
    top: -OVERLAY_LAYOUT.caret / 2,
    width: OVERLAY_LAYOUT.caret,
    height: OVERLAY_LAYOUT.caret,
    backgroundColor: Colors.dark.background,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: Colors.dark.border,
    transform: [{ rotate: '45deg' }],
  },
  panel: {
    borderRadius: OVERLAY_LAYOUT.radius,
    overflow: 'hidden',
    backgroundColor: Colors.dark.background,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
});

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, Math.max(min, max)));
}
