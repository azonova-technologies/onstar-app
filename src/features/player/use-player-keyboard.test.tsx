import { renderHook } from '@testing-library/react-native';

import { focusOf, usePlayerKeyboard, type FocusNode } from '@/features/player/use-player-keyboard';

const node = (tagName: string, role: string | null = null, children: FocusNode[] = []): FocusNode => ({
  tagName,
  getAttribute: (name) => (name === 'role' ? role : null),
  contains: (other) => children.includes(other as FocusNode),
});

const playButton = node('BUTTON');
const slider = node('DIV', 'slider');
const region = node('DIV', 'group', [playButton, slider]);
const body = node('BODY');
const chip = node('DIV', 'radio');

describe('focusOf', () => {
  it('classifies focus for the shortcuts', () => {
    expect(focusOf(null, body, region)).toBe('body');
    expect(focusOf(body, body, region)).toBe('body');
    expect(focusOf(region, body, region)).toBe('player');
    expect(focusOf(slider, body, region)).toBe('player');
    expect(focusOf(playButton, body, region)).toBe('playerButton');
    expect(focusOf(chip, body, region)).toBe('outside');
    expect(focusOf(chip, body, null)).toBe('outside');
  });
});

/** A document stand-in: dispatches keydowns and reports what has focus. */
function makeDocument() {
  const target = new EventTarget() as EventTarget & { activeElement: FocusNode | null; body: FocusNode };
  target.activeElement = body;
  target.body = body;
  return target;
}

function keydown(key: string) {
  const event = new Event('keydown', { cancelable: true });
  Object.assign(event, { key, altKey: false, ctrlKey: false, metaKey: false });
  return event;
}

describe('usePlayerKeyboard', () => {
  it('handles keys on the body and prevents the scroll', async () => {
    const doc = makeDocument();
    const onAction = jest.fn();
    await renderHook(() => usePlayerKeyboard(true, { current: region }, onAction, doc));

    const down = keydown('ArrowDown');
    doc.dispatchEvent(down);
    doc.dispatchEvent(keydown(' '));
    doc.dispatchEvent(keydown('ArrowRight'));

    expect(onAction.mock.calls.map(([action]) => action)).toEqual(['nextEpisode', 'togglePlay', 'seekForward']);
    expect(down.defaultPrevented).toBe(true);
  });

  it('leaves the page alone while a chip elsewhere has focus (↓ still scrolls)', async () => {
    const doc = makeDocument();
    doc.activeElement = chip;
    const onAction = jest.fn();
    await renderHook(() => usePlayerKeyboard(true, { current: region }, onAction, doc));

    const down = keydown('ArrowDown');
    doc.dispatchEvent(down);
    expect(onAction).not.toHaveBeenCalled();
    expect(down.defaultPrevented).toBe(false);
  });

  it('works while focus is inside the player', async () => {
    const doc = makeDocument();
    doc.activeElement = playButton;
    const onAction = jest.fn();
    await renderHook(() => usePlayerKeyboard(true, { current: region }, onAction, doc));

    const space = keydown(' ');
    doc.dispatchEvent(space);
    doc.dispatchEvent(keydown('ArrowUp'));
    expect(onAction.mock.calls.map(([action]) => action)).toEqual(['previousEpisode']);
    expect(space.defaultPrevented).toBe(false);
  });

  it('does nothing while disabled and after unmount', async () => {
    const doc = makeDocument();
    const onAction = jest.fn();
    const hook = await renderHook(
      ({ enabled }: { enabled: boolean }) => usePlayerKeyboard(enabled, { current: region }, onAction, doc),
      { initialProps: { enabled: false } },
    );
    doc.dispatchEvent(keydown('ArrowDown'));
    expect(onAction).not.toHaveBeenCalled();

    await hook.rerender({ enabled: true });
    doc.dispatchEvent(keydown('ArrowDown'));
    expect(onAction).toHaveBeenCalledTimes(1);

    await hook.unmount();
    doc.dispatchEvent(keydown('ArrowDown'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('has no target on iOS / Android', async () => {
    const onAction = jest.fn();
    await renderHook(() => usePlayerKeyboard(true, { current: null }, onAction));
    expect(onAction).not.toHaveBeenCalled();
  });
});
