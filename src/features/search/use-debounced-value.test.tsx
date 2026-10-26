import { act, renderHook } from '@testing-library/react-native';

import { useDebouncedState } from '@/features/search/use-debounced-value';

describe('useDebouncedState', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('follows the typed value only after it stops changing for the delay', async () => {
    const { result } = await renderHook(() => useDebouncedState('', 300));

    await act(async () => result.current.setValue('r'));
    await act(async () => jest.advanceTimersByTime(200));
    await act(async () => result.current.setValue('re'));
    await act(async () => jest.advanceTimersByTime(200));
    expect(result.current.value).toBe('re');
    expect(result.current.debounced).toBe('');

    await act(async () => jest.advanceTimersByTime(100));
    expect(result.current.debounced).toBe('re');
  });

  it('changes both values at once with setNow', async () => {
    const { result } = await renderHook(() => useDebouncedState('revenge', 300));

    await act(async () => result.current.setValue('reven'));
    await act(async () => result.current.setNow(''));
    expect(result.current.value).toBe('');
    expect(result.current.debounced).toBe('');

    await act(async () => jest.advanceTimersByTime(500));
    expect(result.current.debounced).toBe('');
  });

  it('starts from the initial value', async () => {
    const { result } = await renderHook(() => useDebouncedState('naagin', 300));
    expect(result.current.debounced).toBe('naagin');
  });
});
