import { act, render, renderHook, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';

import { ComingSoonToast } from '@/components/ComingSoonToast';
import { SERIES_COPY, SERIES_TIMING } from '@/constants/series';
import { useToast } from '@/hooks/use-toast';

describe('useToast + ComingSoonToast (3.1-E)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('shows a message for 3 s, then clears it', async () => {
    const { result } = await renderHook(() => useToast());
    await act(async () => result.current.show(SERIES_COPY.subscriptionSoon));
    expect(result.current.message).toBe(SERIES_COPY.subscriptionSoon);

    await act(async () => jest.advanceTimersByTime(SERIES_TIMING.toastMs - 1));
    expect(result.current.message).toBe(SERIES_COPY.subscriptionSoon);
    await act(async () => jest.advanceTimersByTime(1));
    expect(result.current.message).toBe('');
  });

  it('restarts the timer and bumps the id when shown again', async () => {
    const { result } = await renderHook(() => useToast());
    await act(async () => result.current.show('A'));
    const firstId = result.current.id;
    await act(async () => jest.advanceTimersByTime(2000));
    await act(async () => result.current.show('A'));
    expect(result.current.id).toBe(firstId + 1);
    await act(async () => jest.advanceTimersByTime(2000));
    expect(result.current.message).toBe('A');
  });

  it('announces on iOS', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    expect(Platform.OS).toBe('ios');
    const { result } = await renderHook(() => useToast());
    await act(async () => result.current.show(SERIES_COPY.subscriptionSoon));
    expect(announce).toHaveBeenCalledWith(SERIES_COPY.subscriptionSoon);
  });

  it('keeps a polite live region mounted and hides the bubble from screen readers', async () => {
    const view = await render(<ComingSoonToast toast={{ message: '', id: 0 }} />);
    expect(screen.getByTestId('toast-live-region')).toHaveTextContent('');
    expect(screen.queryByTestId('toast', { includeHiddenElements: true })).toBeNull();

    await view.rerender(<ComingSoonToast toast={{ message: SERIES_COPY.subscriptionSoon, id: 1 }} />);
    expect(screen.getByTestId('toast-live-region')).toHaveTextContent(SERIES_COPY.subscriptionSoon);
    expect(screen.queryByTestId('toast')).toBeNull();
    expect(screen.getByTestId('toast', { includeHiddenElements: true })).toHaveTextContent(SERIES_COPY.subscriptionSoon);
  });
});

describe('ComingSoonToast announce (3.2)', () => {
  it('with announce off (a modal shows its own copy) the bubble draws but no live region reads it', async () => {
    await render(<ComingSoonToast toast={{ message: 'Hi', id: 1 }} announce={false} />);
    expect(screen.queryByTestId('toast-live-region')).toBeNull();
    expect(screen.getByTestId('toast', { includeHiddenElements: true })).toHaveTextContent('Hi');
  });

  it('a silent message (announce()) is read but not drawn', async () => {
    await render(<ComingSoonToast toast={{ message: 'Episode 4 of 60', id: 2, silent: true }} />);
    expect(screen.getByTestId('toast-live-region')).toHaveTextContent('Episode 4 of 60');
    expect(screen.queryByTestId('toast', { includeHiddenElements: true })).toBeNull();
  });
});
