import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';

import { SERIES_TIMING } from '@/constants/series';
import { useToast } from '@/hooks/use-toast';

describe('useToast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('starts with nothing showing', async () => {
    const { result } = await renderHook(() => useToast());
    expect(result.current).toMatchObject({ message: '', id: 0, silent: false });
  });

  it('show: a visible message that goes after 3 s (the default)', async () => {
    expect(SERIES_TIMING.toastMs).toBe(3000);
    const { result } = await renderHook(() => useToast());
    await act(async () => result.current.show('Coming soon'));
    expect(result.current).toMatchObject({ message: 'Coming soon', id: 1, silent: false });
    await act(async () => {
      jest.advanceTimersByTime(2999);
    });
    expect(result.current.message).toBe('Coming soon');
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.message).toBe('');
  });

  it('announce: marks the message silent (screen readers only)', async () => {
    const { result } = await renderHook(() => useToast());
    await act(async () => result.current.announce('Episode 13 of 60'));
    expect(result.current).toMatchObject({ message: 'Episode 13 of 60', silent: true });
  });

  it('honours a custom duration', async () => {
    const { result } = await renderHook(() => useToast(5000));
    await act(async () => result.current.show('Removed'));
    await act(async () => {
      jest.advanceTimersByTime(4999);
    });
    expect(result.current.message).toBe('Removed');
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.message).toBe('');
  });

  it('showing the same message again re-announces it (new id) and restarts the timer', async () => {
    const { result } = await renderHook(() => useToast());
    await act(async () => result.current.show('Saved'));
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    await act(async () => result.current.show('Saved'));
    expect(result.current.id).toBe(2);
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(result.current.message).toBe('Saved');
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(result.current.message).toBe('');
  });

  it('a message replaces the one before it; show after announce is visible again', async () => {
    const { result } = await renderHook(() => useToast());
    await act(async () => result.current.announce('quiet'));
    await act(async () => result.current.show('loud'));
    expect(result.current).toMatchObject({ message: 'loud', silent: false, id: 2 });
  });

  it('keeps the id after the message goes (the live region does not re-read an empty one)', async () => {
    const { result } = await renderHook(() => useToast());
    await act(async () => result.current.show('Hi'));
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(result.current).toMatchObject({ message: '', id: 1 });
  });

  it('show and announce keep a stable identity (safe in effect dependencies)', async () => {
    const { result, rerender } = await renderHook(() => useToast());
    const { show, announce } = result.current;
    await act(async () => result.current.show('x'));
    await rerender({});
    expect(result.current.show).toBe(show);
    expect(result.current.announce).toBe(announce);
  });

  it('iOS also announces directly (VoiceOver does not read live regions); other platforms do not', async () => {
    const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);
    const ios = jest.replaceProperty(Platform, 'OS', 'ios');
    const view = await renderHook(() => useToast());
    await act(async () => view.result.current.announce('Put back'));
    expect(announce).toHaveBeenCalledWith('Put back');
    ios.restore();

    announce.mockClear();
    const android = jest.replaceProperty(Platform, 'OS', 'android');
    await act(async () => view.result.current.show('Hello'));
    expect(announce).not.toHaveBeenCalled();
    android.restore();
  });

  it('clears its pending timer on unmount, so nothing fires into a gone screen', async () => {
    const { result, unmount } = await renderHook(() => useToast());
    await act(async () => result.current.show('bye'));
    const clear = jest.spyOn(globalThis, 'clearTimeout');
    await unmount();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('unmounting with nothing showing clears nothing', async () => {
    const { unmount } = await renderHook(() => useToast());
    const clear = jest.spyOn(globalThis, 'clearTimeout');
    await unmount();
    expect(clear).not.toHaveBeenCalled();
  });
});
