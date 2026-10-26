import { renderHook } from '@testing-library/react-native';

import { useFeedKeyboard } from '@/features/for-you/use-feed-keyboard';

/** A keydown as the browser would send it, without needing a DOM. */
function keydown(key: string, target: unknown = { tagName: 'BODY', getAttribute: () => null }) {
  const event = new Event('keydown', { cancelable: true });
  Object.assign(event, { key, altKey: false, ctrlKey: false, metaKey: false });
  Object.defineProperty(event, 'target', { value: target });
  return event;
}

describe('useFeedKeyboard', () => {
  it('turns shortcut keys into actions and stops the page from scrolling', async () => {
    const target = new EventTarget();
    const onAction = jest.fn();
    await renderHook(() => useFeedKeyboard(true, onAction, target));

    const down = keydown('ArrowDown');
    target.dispatchEvent(down);
    target.dispatchEvent(keydown(' '));
    target.dispatchEvent(keydown('m'));
    target.dispatchEvent(keydown('l'));
    target.dispatchEvent(keydown('ArrowUp'));

    expect(onAction.mock.calls.map(([action]) => action)).toEqual(['next', 'toggle-play', 'toggle-mute', 'like', 'previous']);
    expect(down.defaultPrevented).toBe(true);
  });

  it('leaves Space alone when a button has focus', async () => {
    const target = new EventTarget();
    const onAction = jest.fn();
    await renderHook(() => useFeedKeyboard(true, onAction, target));

    const space = keydown(' ', { tagName: 'BUTTON' });
    target.dispatchEvent(space);

    expect(onAction).not.toHaveBeenCalled();
    expect(space.defaultPrevented).toBe(false);
  });

  it('does nothing while disabled (another tab is showing) and after unmount', async () => {
    const target = new EventTarget();
    const onAction = jest.fn();
    const hook = await renderHook(({ enabled }: { enabled: boolean }) => useFeedKeyboard(enabled, onAction, target), {
      initialProps: { enabled: false },
    });
    target.dispatchEvent(keydown('ArrowDown'));
    expect(onAction).not.toHaveBeenCalled();

    await hook.rerender({ enabled: true });
    target.dispatchEvent(keydown('ArrowDown'));
    expect(onAction).toHaveBeenCalledTimes(1);

    await hook.unmount();
    target.dispatchEvent(keydown('ArrowDown'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('has no target on iOS / Android', async () => {
    const onAction = jest.fn();
    await renderHook(() => useFeedKeyboard(true, onAction));
    expect(onAction).not.toHaveBeenCalled();
  });
});
