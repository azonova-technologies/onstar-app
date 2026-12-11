import { createContext, useContext, useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';

import { WIDE_LAYOUT_BREAKPOINT } from '@/constants/app-nav';
import { HOME_LAYOUT } from '@/constants/home';
import type { LayoutMetrics } from '@/types/home';

const subscribeToNothing = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Static web HTML is rendered without a window, so the server and the hydration pass both
 * report the narrow layout with no width; React re-renders with real values right after.
 * Native has no hydration, so it gets real values on the first render.
 */
export function useLayoutMetrics(): LayoutMetrics {
  const isHydrated = useSyncExternalStore(subscribeToNothing, getClientSnapshot, getServerSnapshot);
  const { width } = useWindowDimensions();
  const panelWidth = useContext(PanelWidthContext);

  const metrics = layoutMetricsFor(width, isHydrated);
  // Inside a desktop overlay panel the page lays out to the panel (sized for that page), not the window's column.
  return metrics.isWide && panelWidth !== null ? { isWide: true, contentWidth: panelWidth } : metrics;
}

/** Set by `OverlayPanel`: the width its page may use. Null everywhere else. */
export const PanelWidthContext = createContext<number | null>(null);

export function layoutMetricsFor(windowWidth: number, isHydrated: boolean): LayoutMetrics {
  if (!isHydrated || windowWidth <= 0) return { isWide: false, contentWidth: null };
  return {
    isWide: windowWidth >= WIDE_LAYOUT_BREAKPOINT,
    contentWidth: Math.min(windowWidth, HOME_LAYOUT.maxContentWidth),
  };
}

/** True inside a desktop overlay panel. */
export function useInPanel(): boolean {
  return useContext(PanelWidthContext) !== null;
}
