import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { useUpNext } from '@/features/player/use-up-next';
import type { SeriesEpisode } from '@/types/series';

const episodes: SeriesEpisode[] = Array.from({ length: 10 }, (_, index) => ({
  seriesId: 's',
  number: index + 1,
  isLocked: index + 1 >= 8,
}));

type Props = Partial<Parameters<typeof useUpNext>[0]>;

async function setup(initial: Props = {}) {
  const onPlay = jest.fn();
  const onUnlock = jest.fn();
  const onReplay = jest.fn();
  const announce = jest.fn();
  const base = {
    episodes,
    active: 3,
    autoplayNext: true,
    screenReader: false,
    modalOpen: false,
    isVisible: true,
    isFocused: true,
    regionRef: { current: null },
    afterCloseFocusRef: { current: null },
    announce,
    onPlay,
    onUnlock,
    onReplay,
    keyTarget: null,
  };
  const hook = await renderHook((props: Props) => useUpNext({ ...base, ...props }), { initialProps: initial });
  const end = (episode = 3) => act(() => void hook.result.current.episodeEnded(episode));
  const seconds = (count: number) => act(() => void jest.advanceTimersByTime(count * 1000));
  const remaining = () => (hook.result.current.state as { remaining?: number }).remaining;
  return { hook, end, seconds, remaining, onPlay, onUnlock, onReplay, announce };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useUpNext — countdown (3.5)', () => {
  it('ticks 5 → 1 once a second, then plays the next episode once at 0', async () => {
    const t = await setup();
    await t.end();
    expect(t.hook.result.current.state).toMatchObject({ kind: 'upNext', episode: 4, remaining: 5 });
    await t.seconds(1);
    expect(t.remaining()).toBe(4);
    await t.seconds(3);
    expect(t.remaining()).toBe(1);
    expect(t.onPlay).not.toHaveBeenCalled();
    await t.seconds(1);
    expect(t.onPlay).toHaveBeenCalledTimes(1);
    expect(t.onPlay).toHaveBeenCalledWith(4);
    expect(t.hook.result.current.state).toEqual({ kind: 'none' });
    await t.seconds(10);
    expect(t.onPlay).toHaveBeenCalledTimes(1);
  });

  it('announces once when it appears, not every second (3.5-H)', async () => {
    const t = await setup();
    await t.end();
    await t.seconds(3);
    expect(t.announce).toHaveBeenCalledTimes(1);
    expect(t.announce).toHaveBeenCalledWith('Up next: Episode 4, playing in 5 seconds');
  });

  it('Play now: plays at once, no wait', async () => {
    const t = await setup();
    await t.end();
    await act(() => t.hook.result.current.playNow());
    expect(t.onPlay).toHaveBeenCalledWith(4);
    expect(t.hook.result.current.state).toEqual({ kind: 'none' });
  });

  it('Cancel: stops the countdown and stays; Next still plays it', async () => {
    const t = await setup();
    await t.end();
    await t.seconds(2);
    await act(() => t.hook.result.current.cancel());
    expect(t.hook.result.current.state).toEqual({ kind: 'cancelled', episode: 4 });
    await t.seconds(10);
    expect(t.onPlay).not.toHaveBeenCalled();
    await act(() => t.hook.result.current.playNow());
    expect(t.onPlay).toHaveBeenCalledWith(4);
  });

  it('Watch again: clears the overlay and asks for a replay', async () => {
    const t = await setup();
    await t.end();
    await act(() => t.hook.result.current.cancel());
    await act(() => t.hook.result.current.replay());
    expect(t.onReplay).toHaveBeenCalledTimes(1);
    expect(t.hook.result.current.state).toEqual({ kind: 'none' });
  });
});

describe('useUpNext — holds and cancels (3.5-F, G)', () => {
  it.each([
    ['a sheet / dialog / menu opens', { modalOpen: true }],
    ['the app goes to the background or the tab is hidden', { isVisible: false }],
  ])('holds while %s, keeping the seconds left; resumes after', async (_, held) => {
    const t = await setup();
    await t.end();
    await t.seconds(2);
    await t.hook.rerender(held);
    expect(t.hook.result.current.paused).toBe(true);
    await t.seconds(30);
    expect(t.remaining()).toBe(3);
    expect(t.onPlay).not.toHaveBeenCalled();
    await t.hook.rerender({});
    await t.seconds(3);
    expect(t.onPlay).toHaveBeenCalledWith(4);
  });

  it('focus on the card holds it and says "Countdown paused" once', async () => {
    const t = await setup();
    await t.end();
    await act(() => t.hook.result.current.onFocusWithinChange(true));
    expect(t.hook.result.current.paused).toBe(true);
    expect(t.announce).toHaveBeenLastCalledWith('Countdown paused');
    await t.seconds(20);
    expect(t.onPlay).not.toHaveBeenCalled();
    await act(() => t.hook.result.current.onFocusWithinChange(false));
    await t.seconds(5);
    expect(t.onPlay).toHaveBeenCalledWith(4);
  });

  it('leaving the screen cancels it (Watch again / Next on return)', async () => {
    const t = await setup();
    await t.end();
    await t.hook.rerender({ isFocused: false });
    expect(t.hook.result.current.state).toEqual({ kind: 'cancelled', episode: 4 });
    await t.hook.rerender({ isFocused: true });
    await t.seconds(10);
    expect(t.onPlay).not.toHaveBeenCalled();
  });

  it('moving to another episode (swipe, keys, the sheet) drops it', async () => {
    const t = await setup();
    await t.end();
    await t.hook.rerender({ active: 6 });
    expect(t.hook.result.current.state).toEqual({ kind: 'none' });
    await t.seconds(10);
    expect(t.onPlay).not.toHaveBeenCalled();
  });

  it('screen reader on: no countdown, focus goes to Play now', async () => {
    const t = await setup({ screenReader: true });
    await t.end();
    expect(t.hook.result.current.state).toMatchObject({ kind: 'upNext', counting: false });
    expect(t.announce).toHaveBeenCalledWith('Up next: Episode 4');
    const playNow = {};
    t.hook.result.current.playNowRef.current = playNow as never;
    await act(() => void jest.runOnlyPendingTimers());
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenCalledWith(playNow, 'focus');
    await t.seconds(20);
    expect(t.onPlay).not.toHaveBeenCalled();
  });

  it('autoplay off: the card waits, offered with Dismiss', async () => {
    const t = await setup({ autoplayNext: false });
    await t.end();
    expect(t.hook.result.current.state).toMatchObject({ kind: 'upNext', counting: false, autoplayOff: true });
    await t.seconds(20);
    expect(t.onPlay).not.toHaveBeenCalled();
  });
});

describe('useUpNext — other ends', () => {
  it('next locked: no Up next, the Unlock sheet opens (3.5-A)', async () => {
    const t = await setup({ active: 7 });
    await t.end(7);
    expect(t.onUnlock).toHaveBeenCalledWith(8);
    expect(t.hook.result.current.state).toEqual({ kind: 'none' });
    expect(t.announce).not.toHaveBeenCalled();
  });

  it('last released episode: finished; focus moves to its heading', async () => {
    const open = episodes.map((episode) => ({ ...episode, isLocked: false }));
    const t = await setup({ episodes: open, active: 10 });
    await t.end(10);
    expect(t.hook.result.current.state).toEqual({ kind: 'finished' });
    const heading = {};
    t.hook.result.current.headingRef.current = heading as never;
    await act(() => void jest.runOnlyPendingTimers());
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenCalledWith(heading, 'focus');
  });

  it('the player’s onEnded gets false: the finished episode stays on its last frame', async () => {
    const t = await setup();
    let result = true;
    await act(() => {
      result = t.hook.result.current.episodeEnded(3);
    });
    expect(result).toBe(false);
  });
});
