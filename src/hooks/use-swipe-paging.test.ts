import { renderHook } from '@testing-library/react-native';

import { useSwipePaging } from '@/hooks/use-swipe-paging';

function pointer(type: string, x: number, y: number, pointerType = 'touch', id = 1) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, { pointerId: id, pointerType, button: 0, clientX: x, clientY: y });
  return event;
}

function makeTarget() {
  const target = new EventTarget() as EventTarget & { style: { touchAction: string }; setPointerCapture: jest.Mock; releasePointerCapture: jest.Mock };
  target.style = { touchAction: '' };
  target.setPointerCapture = jest.fn();
  target.releasePointerCapture = jest.fn();
  return target;
}

function drag(target: EventTarget, from: [number, number], to: [number, number], pointerType = 'touch') {
  target.dispatchEvent(pointer('pointerdown', ...from, pointerType));
  target.dispatchEvent(pointer('pointermove', (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, pointerType));
  target.dispatchEvent(pointer('pointermove', ...to, pointerType));
  target.dispatchEvent(pointer('pointerup', ...to, pointerType));
}

describe('useSwipePaging', () => {
  it('pages once on a horizontal touch swipe and sets touch-action pan-y', async () => {
    const target = makeTarget();
    const onStep = jest.fn();
    await renderHook(() => useSwipePaging(target, { axis: 'x', onStep }));
    expect(target.style.touchAction).toBe('pan-y pinch-zoom');

    drag(target, [300, 100], [200, 104]);
    drag(target, [200, 100], [320, 98], 'pen');
    expect(onStep.mock.calls).toEqual([[1], [-1]]);
    expect(target.setPointerCapture).toHaveBeenCalled();
  });

  it('still pages with a mouse drag', async () => {
    const target = makeTarget();
    const onStep = jest.fn();
    await renderHook(() => useSwipePaging(target, { axis: 'x', onStep }));
    drag(target, [300, 100], [200, 100], 'mouse');
    expect(onStep).toHaveBeenCalledWith(1);
  });

  it('ignores short drags and vertical drags (page scroll)', async () => {
    const target = makeTarget();
    const onStep = jest.fn();
    await renderHook(() => useSwipePaging(target, { axis: 'x', onStep }));
    drag(target, [300, 100], [270, 100]);
    expect(onStep).not.toHaveBeenCalled();
    drag(target, [300, 100], [290, 300]);
    expect(onStep).not.toHaveBeenCalled();
    expect(target.setPointerCapture).toHaveBeenCalledTimes(1); // only the short horizontal drag locked
  });

  it('does not page when the browser cancels the gesture', async () => {
    const target = makeTarget();
    const onStep = jest.fn();
    await renderHook(() => useSwipePaging(target, { axis: 'x', onStep }));
    target.dispatchEvent(pointer('pointerdown', 300, 100));
    target.dispatchEvent(pointer('pointermove', 200, 100));
    target.dispatchEvent(pointer('pointercancel', 200, 100));
    target.dispatchEvent(pointer('pointerup', 100, 100));
    expect(onStep).not.toHaveBeenCalled();
  });

  it('swallows the click that ends a swipe, but not a plain tap', async () => {
    const target = makeTarget();
    await renderHook(() => useSwipePaging(target, { axis: 'x', onStep: jest.fn() }));
    const tap = new Event('click', { cancelable: true });
    target.dispatchEvent(tap);
    expect(tap.defaultPrevented).toBe(false);

    drag(target, [300, 100], [200, 100]);
    const afterDrag = new Event('click', { cancelable: true });
    target.dispatchEvent(afterDrag);
    expect(afterDrag.defaultPrevented).toBe(true);
    const next = new Event('click', { cancelable: true });
    target.dispatchEvent(next);
    expect(next.defaultPrevented).toBe(false);
  });

  it('vertical axis: swipe up is next, swipe down is previous, touch-action pinch-zoom', async () => {
    const target = makeTarget();
    const onStep = jest.fn();
    await renderHook(() => useSwipePaging(target, { axis: 'y', onStep }));
    expect(target.style.touchAction).toBe('pinch-zoom');
    drag(target, [100, 400], [102, 300]);
    drag(target, [100, 300], [98, 420]);
    drag(target, [100, 300], [220, 310]);
    expect(onStep.mock.calls).toEqual([[1], [-1]]);
  });

  it('leaves gestures that start inside an ignored element alone', async () => {
    const target = makeTarget();
    const onStep = jest.fn();
    await renderHook(() => useSwipePaging(target, { axis: 'y', ignoreIn: '.panel', onStep }));
    const down = pointer('pointerdown', 100, 400);
    Object.defineProperty(down, 'target', { value: { closest: (selector: string) => (selector === '.panel' ? {} : null) } });
    target.dispatchEvent(down);
    target.dispatchEvent(pointer('pointermove', 100, 200));
    target.dispatchEvent(pointer('pointerup', 100, 200));
    expect(onStep).not.toHaveBeenCalled();
  });

  it('does not page when a second finger joins (pinch)', async () => {
    const target = makeTarget();
    const onStep = jest.fn();
    await renderHook(() => useSwipePaging(target, { axis: 'x', onStep }));
    target.dispatchEvent(pointer('pointerdown', 300, 100, 'touch', 1));
    target.dispatchEvent(pointer('pointerdown', 340, 100, 'touch', 2));
    target.dispatchEvent(pointer('pointermove', 180, 100, 'touch', 1));
    target.dispatchEvent(pointer('pointerup', 180, 100, 'touch', 1));
    target.dispatchEvent(pointer('pointerup', 460, 100, 'touch', 2));
    expect(onStep).not.toHaveBeenCalled();
    drag(target, [300, 100], [200, 100]);
    expect(onStep.mock.calls).toEqual([[1]]);
  });

  it('does nothing when disabled or without a target, and restores touch-action', async () => {
    const target = makeTarget();
    const onStep = jest.fn();
    await renderHook(() => useSwipePaging(target, { axis: 'x', enabled: false, onStep }));
    drag(target, [300, 100], [200, 100]);
    await renderHook(() => useSwipePaging(null, { axis: 'x', onStep }));
    expect(onStep).not.toHaveBeenCalled();
    expect(target.style.touchAction).toBe('');

    const { unmount } = await renderHook(() => useSwipePaging(target, { axis: 'x', onStep }));
    await unmount();
    expect(target.style.touchAction).toBe('');
  });
});
