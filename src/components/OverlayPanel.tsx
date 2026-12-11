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
import { useNavChrome, type NavAnchor } from '@/store/nav-chrome';
import type { PressableInteractionState } from '@/types/onboarding';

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
 * chrome and stays usable, so the panel is a labelled region, not a modal dialog. Closes with the ×
 * just outside its top-right corner (top-left under the bar's right half) (outside, so it never covers a page's own top-right control:
 * My List's Edit, Profile's bell), Esc, or a click on the dimmed Home; the top-bar links still work. The URL stays the page's own, so deep
 * links and Back work, and the page lays out to the panel's width (`PanelWidthContext`). It sits
 * centred under its top-bar item (kept inside the window) with a pointer aimed at it, and is only as
 * tall as its page, so no empty band shows below; For You also hugs the player's width. Phones get
 * the page itself, unchanged.
 */
export function OverlayPanel({ title, onClose, size, anchor, closeOnEscape = true, children, keyTarget = defaultKeyTarget() }: OverlayPanelProps) {
  const { isWide } = useLayoutMetrics();
  const window = useWindowDimensions();
  const isFocused = useIsFocused();
  const [areaHeight, setAreaHeight] = useState(0);
  const [hugWidth, setHugWidth] = useState(0);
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

  // Room for the × on the right, mirrored on the left.
  const closeRoom = OVERLAY_LAYOUT.closeSize + OVERLAY_LAYOUT.closeGap;
  const panelWidth = Math.min(window.width - (OVERLAY_LAYOUT.edge + closeRoom) * 2, OVERLAY_LAYOUT.width[size]);
  const room = (areaHeight || window.height - APP_NAV_LAYOUT.topNavHeight) - OVERLAY_LAYOUT.top - OVERLAY_LAYOUT.bottom;
  // For You's player sets its own width (from the height), so the panel hugs it rather than leaving bands beside it.
  const hugs = size === 'forYou';
  const width = hugs && hugWidth > 0 ? hugWidth : panelWidth;
  const centre = anchorBox ? anchorBox.x + anchorBox.width / 2 : window.width / 2;
  // Under the right half of the bar (Search, VIP, avatar) the × goes on the panel's left, so the panel can reach its item.
  const closeOnLeft = anchorBox !== undefined && centre > window.width / 2;
  const left = closeOnLeft
    ? clamp(centre - width / 2, OVERLAY_LAYOUT.edge + closeRoom, window.width - OVERLAY_LAYOUT.edge - width)
    : clamp(centre - width / 2, OVERLAY_LAYOUT.edge, window.width - OVERLAY_LAYOUT.edge - closeRoom - width);
  const caretLeft = clamp(centre - OVERLAY_LAYOUT.caret / 2, left + OVERLAY_LAYOUT.radius, left + width - OVERLAY_LAYOUT.radius - OVERLAY_LAYOUT.caret);
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setAreaHeight(nativeEvent.layout.height);
  const onPanelLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    if (hugs && Math.round(nativeEvent.layout.width) !== hugWidth) setHugWidth(Math.round(nativeEvent.layout.width));
  };

  return (
    <View style={styles.root} onLayout={onLayout} testID="overlay-panel-root">
      <View ref={backdropRef} aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill} testID="overlay-backdrop">
        <HomeScreen backdrop />
      </View>
      {/* A click outside the panel closes it, as a drop-down does. Mouse only: keyboard has the × and Esc. */}
      <Pressable aria-hidden focusable={false} tabIndex={-1} onPress={onClose} testID="overlay-scrim" style={[StyleSheet.absoluteFill, styles.scrim]} />
      {/* The ×, and the pointer at the item, hang off this frame, so they stay on the panel's real edges. */}
      <View style={{ marginLeft: left }} testID="overlay-frame">
        <View
          role="region"
          aria-label={title}
          testID="overlay-panel"
          onLayout={onPanelLayout}
          style={[styles.panel, hugs ? { height: room, maxWidth: panelWidth } : { width: panelWidth, maxHeight: room }]}>
          <PanelWidthContext.Provider value={panelWidth}>{children}</PanelWidthContext.Provider>
        </View>
        {anchorBox ? <View aria-hidden pointerEvents="none" testID="overlay-caret" style={[styles.caret, { left: caretLeft - left }]} /> : null}
        <Pressable
          role="button"
          aria-label={OVERLAY_COPY.close(title)}
          testID="overlay-close"
          onPress={onClose}
          style={(state: PressableInteractionState) => [
            styles.close,
            closeOnLeft ? { right: '100%', marginRight: OVERLAY_LAYOUT.closeGap } : { left: '100%', marginLeft: OVERLAY_LAYOUT.closeGap },
            { opacity: pressableOpacity(state) },
            state.hovered ? styles.closeHover : null,
          ]}>
          <CloseIcon color={Colors.dark.text} size={22} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', alignItems: 'flex-start', paddingTop: OVERLAY_LAYOUT.top },
  scrim: { backgroundColor: Colors.dark.overlayScrim },
  close: {
    position: 'absolute',
    top: 0,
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
