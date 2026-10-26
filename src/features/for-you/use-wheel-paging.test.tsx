import { renderHook } from '@testing-library/react-native';

import { FOR_YOU_TIMING } from '@/constants/for-you';
import { useWheelPaging } from '@/features/for-you/use-wheel-paging';

function wheel(deltaY: number) {
  const event = new Event('wheel', { cancelable: true });
  Object.assign(event, { deltaY });
  return event;
}

describe('useWheelPaging', () => {
  let now = 1_000_000;

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('moves one card per gesture, then ignores the rest of it', async () => {
    const target = new EventTarget();
    const onStep = jest.fn();
    await renderHook(() => useWheelPaging(target, true, onStep));

    const first = wheel(120);
    target.dispatchEvent(first);
    target.dispatchEvent(wheel(120));
    target.dispatchEvent(wheel(90));
    expect(onStep.mock.calls).toEqual([[1]]);
    expect(first.defaultPrevented).toBe(true);

    now += FOR_YOU_TIMING.wheelCooldownMs + 1;
    target.dispatchEvent(wheel(-120));
    expect(onStep.mock.calls).toEqual([[1], [-1]]);
  });

  it('ignores tiny trackpad movements', async () => {
    const target = new EventTarget();
    const onStep = jest.fn();
    await renderHook(() => useWheelPaging(target, true, onStep));
    target.dispatchEvent(wheel(4));
    expect(onStep).not.toHaveBeenCalled();
  });

  it('does nothing when disabled', async () => {
    const target = new EventTarget();
    const onStep = jest.fn();
    await renderHook(() => useWheelPaging(target, false, onStep));
    target.dispatchEvent(wheel(120));
    expect(onStep).not.toHaveBeenCalled();
  });
});
