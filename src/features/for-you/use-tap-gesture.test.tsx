import { act, renderHook } from '@testing-library/react-native';

import { FOR_YOU_TIMING } from '@/constants/for-you';
import { useTapGesture } from '@/features/for-you/use-tap-gesture';

describe('useTapGesture', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  async function setup() {
    const onSingleTap = jest.fn();
    const onDoubleTap = jest.fn();
    const hook = await renderHook(() => useTapGesture({ onSingleTap, onDoubleTap }));
    return { onSingleTap, onDoubleTap, press: () => hook.result.current(), unmount: hook.unmount };
  }

  it('fires a single tap only after the double-tap window', async () => {
    const { onSingleTap, onDoubleTap, press } = await setup();
    press();
    expect(onSingleTap).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(FOR_YOU_TIMING.doubleTapMs));
    expect(onSingleTap).toHaveBeenCalledTimes(1);
    expect(onDoubleTap).not.toHaveBeenCalled();
  });

  it('fires a double tap and never the single tap', async () => {
    const { onSingleTap, onDoubleTap, press } = await setup();
    press();
    await act(async () => jest.advanceTimersByTime(FOR_YOU_TIMING.doubleTapMs - 50));
    press();
    await act(async () => jest.advanceTimersByTime(FOR_YOU_TIMING.doubleTapMs * 2));
    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    expect(onSingleTap).not.toHaveBeenCalled();
  });

  it('treats two slow taps as two single taps', async () => {
    const { onSingleTap, onDoubleTap, press } = await setup();
    press();
    await act(async () => jest.advanceTimersByTime(FOR_YOU_TIMING.doubleTapMs + 10));
    press();
    await act(async () => jest.advanceTimersByTime(FOR_YOU_TIMING.doubleTapMs + 10));
    expect(onSingleTap).toHaveBeenCalledTimes(2);
    expect(onDoubleTap).not.toHaveBeenCalled();
  });

  it('drops a pending tap on unmount', async () => {
    const { onSingleTap, press, unmount } = await setup();
    press();
    await unmount();
    jest.advanceTimersByTime(FOR_YOU_TIMING.doubleTapMs);
    expect(onSingleTap).not.toHaveBeenCalled();
  });
});
