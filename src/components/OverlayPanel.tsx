import { applyInert } from '@/components/InactiveTabGuard';
import { OverlayBackdrop } from '@/components/OverlayBackdrop';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { APP_NAV_LAYOUT, OVERLAY_LAYOUT, type OverlaySize } from '@/constants/app-nav';
import { Glass } from '@/constants/theme';
import { PanelWidthContext, useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useNavChrome, type NavAnchor } from '@/store/nav-chrome';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  /**
   * Off when the page supplies its own live backdrop (Search: the running Home hero) — the static
   * charcoal stage would cover it.
   */
  stage?: boolean;
  children: ReactNode;
  /** Where Esc is heard; the document on web. Tests pass their own. */
  keyTarget?: KeyTarget | null;
};

type KeyTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

function defaultKeyTarget(): KeyTarget | null {
  return Platform.OS === 'web' && typeof document !== 'undefined' ? document : null;
}

/** A sheet or dialog of the page is open: Esc closes that first, not the panel. */
function innerDialogOpen(): boolean {
  return typeof document !== 'undefined' && document.querySelector('[aria-modal="true"], [role="dialog"]') !== null;
}

/**
 * Desktop web (≥ 768 px): frosted panel dropped down under the top bar, overlaying whatever is
 * behind it (Search: the running Home hero). Closing uses `onClose` (usually `router.back()`), so
 * For You → Search → Esc returns to For You without remounting Home or refreshing the banner.
 */
export function OverlayPanel({ title, onClose, size, anchor, closeOnEscape = true, stage = true, children, keyTarget = defaultKeyTarget() }: OverlayPanelProps) {
  const { isWide } = useLayoutMetrics();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [areaHeight, setAreaHeight] = useState(0);
  const anchorBox = useNavChrome((state) => (anchor ? state.anchors[anchor] : undefined));
  const backdropRef = useRef<View>(null);

  useEffect(() => {
    applyInert(backdropRef.current as unknown as { inert?: boolean } | null, false);
  });

  useEffect(() => {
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
  // The panel drops down directly under the top bar, over the page behind it.
  const topOffset = insets.top + APP_NAV_LAYOUT.topNavHeight + OVERLAY_LAYOUT.top;
  const room = (areaHeight || window.height) - topOffset - OVERLAY_LAYOUT.bottom;
  const centre = anchorBox ? anchorBox.x + anchorBox.width / 2 : window.width / 2;
  const left = clamp(centre - width / 2, OVERLAY_LAYOUT.edge, window.width - OVERLAY_LAYOUT.edge - width);
  const caretLeft = clamp(centre - OVERLAY_LAYOUT.caret / 2, left + OVERLAY_LAYOUT.radius, left + width - OVERLAY_LAYOUT.radius - OVERLAY_LAYOUT.caret);
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setAreaHeight(nativeEvent.layout.height);

  return (
    <View style={[StyleSheet.absoluteFill, styles.root, { paddingTop: topOffset }]} onLayout={onLayout} testID="overlay-panel-root">
      {stage ? (
        <View ref={backdropRef} aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill} testID="overlay-backdrop">
          <OverlayBackdrop />
        </View>
      ) : null}
      <Pressable aria-hidden focusable={false} tabIndex={-1} onPress={onClose} testID="overlay-scrim" style={StyleSheet.absoluteFill} />
      <View style={[styles.frame, { marginLeft: left }]} testID="overlay-frame">
        <GlassSurface intensity={Glass.blur} strong style={[styles.panel, { width, maxHeight: room, borderRadius: OVERLAY_LAYOUT.radius }]}>
          <View role="region" aria-label={title} testID="overlay-panel" style={styles.panelInner}>
            <PanelWidthContext.Provider value={width}>{children}</PanelWidthContext.Provider>
          </View>
        </GlassSurface>
        {anchorBox ? <View aria-hidden pointerEvents="none" testID="overlay-caret" style={[styles.caret, { left: caretLeft - left }]} /> : null}
      </View>
    </View>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, Math.max(min, max)));
}

const styles = StyleSheet.create({
  // Absolute over the whole page (StyleSheet.absoluteFill at the call site): the panel floats
  // over what is behind it instead of flowing after it (in-flow, a tall hero backdrop pushed the
  // panel to the bottom half of the window).
  root: { alignItems: 'flex-start' },
  frame: {
    // Web: soft drop-in (Apple-like ease-out). Native ignores unknown transition keys.
    ...(Platform.OS === 'web'
      ? ({ transitionProperty: 'opacity, transform', transitionDuration: '240ms', transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)' } as object)
      : null),
  },
  panel: { overflow: 'hidden' },
  panelInner: { flexGrow: 1, maxHeight: '100%' },
  caret: {
    position: 'absolute',
    top: -OVERLAY_LAYOUT.caret / 2,
    width: OVERLAY_LAYOUT.caret,
    height: OVERLAY_LAYOUT.caret,
    backgroundColor: Glass.fillStrong,
    transform: [{ rotate: '45deg' }],
  },
});
