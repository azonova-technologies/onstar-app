import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { createRef } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { UNLOCK_COPY } from '@/constants/player';
import { SERIES_COPY } from '@/constants/series';
import { isSheetDismissDrag, UnlockSheet, type UnlockSheetProps } from '@/features/player/UnlockSheet';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const props = (overrides: Partial<UnlockSheetProps> = {}): UnlockSheetProps => ({
  episode: 13,
  presentation: 'sheet',
  reducedMotion: true,
  onClose: jest.fn(),
  onComingSoon: jest.fn(),
  toast: { message: '', id: 0 },
  ...overrides,
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('UnlockSheet (3.2 §1.3)', () => {
  it('shows the lock, the price and balance, both buttons and ×, as a named modal dialog', async () => {
    await render(<UnlockSheet {...props()} />);
    const sheet = screen.getByTestId('unlock-sheet');
    expect(sheet).toHaveProp('role', 'dialog');
    expect(sheet).toHaveProp('aria-label', 'EP 13 is locked');
    expect(screen.getByTestId('unlock-root')).toHaveProp('accessibilityViewIsModal', true);
    // The dialog's own live region is not hidden by the modal flag.
    expect(screen.getByTestId('toast-live-region')).toBeTruthy();
    expect(within(sheet).getByRole('heading', { name: 'EP 13 is locked' })).toBeTruthy();
    expect(within(sheet).getByText('60 coins · your balance 120 coins')).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: SERIES_COPY.getCoinsAndUnlock })).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: SERIES_COPY.goVip })).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: UNLOCK_COPY.close })).toBeTruthy();
  });

  it('both buttons only show the coming-soon toast; nothing closes or unlocks', async () => {
    const onComingSoon = jest.fn();
    const onClose = jest.fn();
    await render(<UnlockSheet {...props({ onComingSoon, onClose })} />);
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.getCoinsAndUnlock }));
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.goVip }));
    expect(onComingSoon).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('draws the toast inside the modal so it isn’t hidden behind it', async () => {
    await render(<UnlockSheet {...props({ toast: { message: SERIES_COPY.subscriptionSoon, id: 1 } })} />);
    expect(screen.getByTestId('toast', { includeHiddenElements: true })).toHaveTextContent(SERIES_COPY.subscriptionSoon);
  });

  it('closes from ×, the backdrop and Android back / Escape (onRequestClose)', async () => {
    const onClose = jest.fn();
    await render(<UnlockSheet {...props({ onClose })} />);
    await fireEvent.press(screen.getByRole('button', { name: UNLOCK_COPY.close }));
    await fireEvent.press(screen.getByTestId('unlock-backdrop', { includeHiddenElements: true }));
    await fireEvent(screen.getByTestId('unlock-modal'), 'requestClose');
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('swipe down closes past 80 px; a short or sideways drag doesn’t', () => {
    expect(isSheetDismissDrag({ dx: 0, dy: 81 })).toBe(true);
    expect(isSheetDismissDrag({ dx: 0, dy: 80 })).toBe(false);
    expect(isSheetDismissDrag({ dx: 0, dy: -120 })).toBe(false);
    expect(isSheetDismissDrag({ dx: 200, dy: 90 })).toBe(false);
  });

  it('moves focus to its heading on open and back to a given target on close', async () => {
    const target = createRef<View>();
    const view = await render(
      <>
        <View ref={target} testID="target" />
        <UnlockSheet {...props({ returnFocusRef: target })} />
      </>,
    );
    await act(async () => jest.runOnlyPendingTimers());
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenCalledTimes(1);

    await view.rerender(
      <>
        <View ref={target} testID="target" />
        <UnlockSheet {...props({ episode: null, returnFocusRef: undefined })} />
      </>,
    );
    await act(async () => jest.runOnlyPendingTimers());
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenLastCalledWith(target.current, 'focus');
  });

  it('dialog presentation for desktop; closed renders nothing', async () => {
    const view = await render(<UnlockSheet {...props({ presentation: 'dialog' })} />);
    expect(screen.getByTestId('unlock-sheet')).toBeTruthy();
    await view.rerender(<UnlockSheet {...props({ episode: null })} />);
    expect(screen.queryByTestId('unlock-sheet')).toBeNull();
  });
});
