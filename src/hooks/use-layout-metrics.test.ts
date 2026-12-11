import { renderHook } from '@testing-library/react-native';
import { createElement, type ReactNode } from 'react';
import { Dimensions } from 'react-native';

import { WIDE_LAYOUT_BREAKPOINT } from '@/constants/app-nav';
import { HOME_LAYOUT } from '@/constants/home';
import { layoutMetricsFor, PanelWidthContext, useLayoutMetrics } from '@/hooks/use-layout-metrics';

describe('layoutMetricsFor', () => {
  it('uses the full window width on phones', () => {
    expect(layoutMetricsFor(375, true)).toEqual({ isWide: false, contentWidth: 375 });
  });

  it('switches to the wide layout at the breakpoint', () => {
    expect(layoutMetricsFor(WIDE_LAYOUT_BREAKPOINT - 1, true).isWide).toBe(false);
    expect(layoutMetricsFor(WIDE_LAYOUT_BREAKPOINT, true)).toEqual({
      isWide: true,
      contentWidth: WIDE_LAYOUT_BREAKPOINT,
    });
  });

  it('caps the column on very wide windows', () => {
    expect(layoutMetricsFor(1440, true)).toEqual({ isWide: true, contentWidth: HOME_LAYOUT.maxContentWidth });
  });

  it('reports no width before hydration or without a window', () => {
    expect(layoutMetricsFor(1440, false)).toEqual({ isWide: false, contentWidth: null });
    expect(layoutMetricsFor(0, true)).toEqual({ isWide: false, contentWidth: null });
  });
});

describe('useLayoutMetrics', () => {
  it('reads the current window', async () => {
    const { width } = Dimensions.get('window');
    const { result } = await renderHook(() => useLayoutMetrics());

    expect(result.current).toEqual(layoutMetricsFor(width, true));
  });

  it('lays out to an overlay panel on wide windows, and ignores it on phones', async () => {
    const inPanel = ({ children }: { children: ReactNode }) => createElement(PanelWidthContext.Provider, { value: 1200 }, children);
    const window = Dimensions.get('window');
    const spy = jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, width: 1440 });
    const wide = await renderHook(() => useLayoutMetrics(), { wrapper: inPanel });
    // The panel's width, even past the 960 px column of ordinary pages.
    expect(wide.result.current).toEqual({ isWide: true, contentWidth: 1200 });
    spy.mockReturnValue({ ...window, width: 390 });
    const phone = await renderHook(() => useLayoutMetrics(), { wrapper: inPanel });
    expect(phone.result.current).toEqual({ isWide: false, contentWidth: 390 });
    spy.mockRestore();
  });
});
