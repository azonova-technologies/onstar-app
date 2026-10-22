import { useSyncExternalStore } from 'react';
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

  return layoutMetricsFor(width, isHydrated);
}

export function layoutMetricsFor(windowWidth: number, isHydrated: boolean): LayoutMetrics {
  if (!isHydrated || windowWidth <= 0) return { isWide: false, contentWidth: null };
  return {
    isWide: windowWidth >= WIDE_LAYOUT_BREAKPOINT,
    contentWidth: Math.min(windowWidth, HOME_LAYOUT.maxContentWidth),
  };
}
