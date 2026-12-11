import { act, renderHook } from '@testing-library/react-native';
import { Platform, type PointerEvent } from 'react-native';

import { useMouseHover } from '@/hooks/use-mouse-hover';

const pointer = (pointerType: string) => ({ nativeEvent: { pointerType } }) as unknown as PointerEvent;

describe('useMouseHover', () => {
  afterEach(() => jest.restoreAllMocks());

  it('on the web, only a mouse hovers; touch and pen never do', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const { result } = await renderHook(() => useMouseHover());
    const props = result.current.hoverProps as { onPointerEnter: (e: PointerEvent) => void; onPointerLeave: () => void };

    await act(() => props.onPointerEnter(pointer('touch')));
    expect(result.current.hovered).toBe(false);
    await act(() => props.onPointerEnter(pointer('mouse')));
    expect(result.current.hovered).toBe(true);
    await act(() => props.onPointerLeave());
    expect(result.current.hovered).toBe(false);
  });

  it('native apps get no hover at all', async () => {
    const { result } = await renderHook(() => useMouseHover());
    expect(result.current).toMatchObject({ hovered: false, moving: false, hoverProps: {} });
  });
});
