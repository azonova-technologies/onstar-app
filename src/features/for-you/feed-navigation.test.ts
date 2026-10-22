import {
  clampIndex,
  feedKeyAction,
  indexFromOffset,
  isInPlayerWindow,
  isInteractiveTarget,
  isPlaybackWanted,
  shouldLoadMore,
  toggledIntent,
  wheelStep,
  type FeedKeyEvent,
} from '@/features/for-you/feed-navigation';

const key = (k: string, overrides: Partial<FeedKeyEvent> = {}): FeedKeyEvent => ({
  key: k,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  target: { tagName: 'BODY', getAttribute: () => null },
  ...overrides,
});

describe('active index', () => {
  it('clamps to the feed', () => {
    expect(clampIndex(-1, 5)).toBe(0);
    expect(clampIndex(9, 5)).toBe(4);
    expect(clampIndex(3, 0)).toBe(0);
  });

  it('picks the card more than half on screen', () => {
    expect(indexFromOffset(0, 700, 5)).toBe(0);
    expect(indexFromOffset(349, 700, 5)).toBe(0);
    expect(indexFromOffset(351, 700, 5)).toBe(1);
    expect(indexFromOffset(99_999, 700, 5)).toBe(4);
    expect(indexFromOffset(100, 0, 5)).toBe(0);
  });

  it('keeps players for the previous card, the active one and the next two', () => {
    const mounted = [0, 1, 2, 3, 4, 5, 6].filter((index) => isInPlayerWindow(index, 3));
    expect(mounted).toEqual([2, 3, 4, 5]);
  });

  it('asks for more when three or fewer cards are left', () => {
    expect(shouldLoadMore(0, 5)).toBe(false);
    expect(shouldLoadMore(1, 5)).toBe(false);
    expect(shouldLoadMore(2, 5)).toBe(true);
    expect(shouldLoadMore(0, 0)).toBe(false);
  });
});

describe('playback intent', () => {
  it('autoplays only when reduced motion is known to be off', () => {
    expect(isPlaybackWanted('auto', false)).toBe(true);
    expect(isPlaybackWanted('auto', true)).toBe(false);
    expect(isPlaybackWanted('auto', null)).toBe(false);
  });

  it('lets the user’s own play / pause win', () => {
    expect(isPlaybackWanted('playing', true)).toBe(true);
    expect(isPlaybackWanted('paused', false)).toBe(false);
    expect(toggledIntent(true)).toBe('paused');
    expect(toggledIntent(false)).toBe('playing');
  });
});

describe('wheelStep', () => {
  it('ignores small movements and steps one card otherwise', () => {
    expect(wheelStep(10)).toBe(0);
    expect(wheelStep(-10)).toBe(0);
    expect(wheelStep(120)).toBe(1);
    expect(wheelStep(-120)).toBe(-1);
  });
});

describe('feedKeyAction', () => {
  it.each([
    ['ArrowDown', 'next'],
    ['ArrowUp', 'previous'],
    [' ', 'toggle-play'],
    ['m', 'toggle-mute'],
    ['M', 'toggle-mute'],
    ['l', 'like'],
    ['L', 'like'],
    ['Enter', null],
    ['ArrowLeft', null],
  ])('%j → %s', (k, expected) => {
    expect(feedKeyAction(key(k))).toBe(expected);
  });

  it('leaves shortcuts with modifier keys to the browser', () => {
    expect(feedKeyAction(key('l', { ctrlKey: true }))).toBeNull();
    expect(feedKeyAction(key('ArrowDown', { metaKey: true }))).toBeNull();
    expect(feedKeyAction(key('m', { altKey: true }))).toBeNull();
  });

  it('does nothing while focus is on a button, link or field', () => {
    const on = (target: unknown) => feedKeyAction(key(' ', { target }));
    expect(on({ tagName: 'BUTTON' })).toBeNull();
    expect(on({ tagName: 'input' })).toBeNull();
    expect(on({ tagName: 'DIV', getAttribute: (name: string) => (name === 'role' ? 'button' : null) })).toBeNull();
    expect(on({ tagName: 'DIV', isContentEditable: true })).toBeNull();
    expect(on({ tagName: 'DIV', getAttribute: () => 'group' })).toBe('toggle-play');
  });

  it('treats a missing target as the page', () => {
    expect(isInteractiveTarget(null)).toBe(false);
    expect(feedKeyAction(key('ArrowDown', { target: null }))).toBe('next');
  });
});
