import { act, renderHook } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import { AppState, type AppStateStatus } from 'react-native';

import { useScreenVisible } from '@/features/for-you/use-screen-visible';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn() }));

const focused = jest.mocked(useIsFocused);

describe('useScreenVisible', () => {
  let emit: (state: AppStateStatus) => void = () => {};
  const remove = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    focused.mockReturnValue(true);
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      emit = listener as (state: AppStateStatus) => void;
      return { remove };
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('is visible while focused and in the foreground', async () => {
    const { result } = await renderHook(() => useScreenVisible());
    expect(result.current).toBe(true);
  });

  it('hides when another tab is showing', async () => {
    focused.mockReturnValue(false);
    const { result } = await renderHook(() => useScreenVisible());
    expect(result.current).toBe(false);
  });

  it('hides when the app goes to the background (or the browser tab is hidden) and comes back', async () => {
    const { result, unmount } = await renderHook(() => useScreenVisible());

    await act(async () => emit('background'));
    expect(result.current).toBe(false);
    await act(async () => emit('active'));
    expect(result.current).toBe(true);
    await act(async () => emit('inactive'));
    expect(result.current).toBe(false);

    await unmount();
    expect(remove).toHaveBeenCalled();
  });
});
