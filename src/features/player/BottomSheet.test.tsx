import { act, fireEvent, isHiddenFromAccessibility, render, screen } from '@testing-library/react-native';
import { createRef } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';

import { SHEET_COPY } from '@/constants/player';
import { BottomSheet, isSheetDismissDrag, SheetCloseButton, type BottomSheetProps } from '@/features/player/BottomSheet';
import { createPanDriver } from '@/test-support/pan-gesture';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));

const headingRef = createRef<Text>();
const props = (overrides: Partial<BottomSheetProps> = {}): BottomSheetProps => ({
  visible: true,
  presentation: 'sheet',
  reducedMotion: true,
  label: 'Test sheet',
  testID: 'demo',
  onClose: jest.fn(),
  toast: { message: '', id: 0 },
  headingRef,
  children: <Text ref={headingRef}>Heading</Text>,
  ...overrides,
});

describe('isSheetDismissDrag', () => {
  it('needs more than 80 px down, and mostly vertical', () => {
    expect(isSheetDismissDrag({ dx: 0, dy: 81 })).toBe(true);
    expect(isSheetDismissDrag({ dx: 0, dy: 80 })).toBe(false);
    expect(isSheetDismissDrag({ dx: 90, dy: 85 })).toBe(false);
    expect(isSheetDismissDrag({ dx: 0, dy: -200 })).toBe(false);
  });
});

describe('BottomSheet', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders nothing while closed', async () => {
    await render(<BottomSheet {...props({ visible: false })} />);
    expect(screen.queryByTestId('demo-sheet')).toBeNull();
    expect(screen.queryByText('Heading')).toBeNull();
  });

  it('is a labelled dialog on native, with iOS told the screen behind is hidden', async () => {
    await render(<BottomSheet {...props()} />);
    const sheet = screen.getByTestId('demo-sheet');
    expect(sheet).toHaveProp('role', 'dialog');
    expect(sheet).toHaveProp('aria-label', 'Test sheet');
    expect(screen.getByTestId('demo-root')).toHaveProp('accessibilityViewIsModal', true);
  });

  it('the backdrop closes it but is not a screen-reader stop', async () => {
    const onClose = jest.fn();
    await render(<BottomSheet {...props({ onClose })} />);
    const backdrop = screen.getByTestId('demo-backdrop', { includeHiddenElements: true });
    expect(backdrop).toHaveProp('accessible', false);
    expect(backdrop).toHaveProp('importantForAccessibility', 'no');
    await fireEvent.press(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Android back closes it (onRequestClose)', async () => {
    const onClose = jest.fn();
    await render(<BottomSheet {...props({ onClose })} />);
    await fireEvent(screen.getByTestId('demo-modal', { includeHiddenElements: true }), 'requestClose');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a sheet has a grab handle hidden from screen readers; a dialog has none', async () => {
    const sheet = await render(<BottomSheet {...props()} />);
    expect(screen.getByLabelText(SHEET_COPY.handle, { includeHiddenElements: true })).toBeTruthy();
    expect(isHiddenFromAccessibility(screen.getByLabelText(SHEET_COPY.handle, { includeHiddenElements: true }))).toBe(true);
    await sheet.unmount();
    await render(<BottomSheet {...props({ presentation: 'dialog' })} />);
    expect(screen.queryByLabelText(SHEET_COPY.handle, { includeHiddenElements: true })).toBeNull();
  });

  it.each([
    ['sheet', false, 'slide'],
    ['dialog', false, 'fade'],
    ['sheet', true, 'none'],
    ['sheet', null, 'none'],
  ] as const)('animation: %s, reduced motion %s → %s', async (presentation, reducedMotion, expected) => {
    await render(<BottomSheet {...props({ presentation, reducedMotion })} />);
    expect(screen.getByTestId('demo-modal', { includeHiddenElements: true })).toHaveProp('animationType', expected);
  });

  it('draws the toast inside the sheet', async () => {
    await render(<BottomSheet {...props({ toast: { message: 'Coming soon', id: 1 } })} />);
    expect(screen.getByTestId('toast', { includeHiddenElements: true })).toHaveTextContent('Coming soon');
  });

  it('moves focus to the heading on open', async () => {
    await render(<BottomSheet {...props()} />);
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenCalledWith(expect.anything(), 'focus');
  });

  describe('swipe down on a sheet', () => {
    const drag = async (dy: number, dx = 0) => {
      const driver = createPanDriver(screen.getByTestId('demo-sheet').props, { x: 100, y: 100 });
      await driver.down();
      await driver.move(dx, 12, 10);
      await driver.move(dx, dy, 100);
      await driver.release();
    };

    it('closes past 80 px', async () => {
      const onClose = jest.fn();
      await render(<BottomSheet {...props({ onClose })} />);
      await drag(120);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('a short drag springs back without closing', async () => {
      const onClose = jest.fn();
      await render(<BottomSheet {...props({ onClose })} />);
      await drag(40);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('a sideways drag does not close', async () => {
      const onClose = jest.fn();
      await render(<BottomSheet {...props({ onClose })} />);
      await drag(90, 200);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('a dialog (desktop) takes no drag at all', async () => {
      await render(<BottomSheet {...props({ presentation: 'dialog' })} />);
      expect(screen.getByTestId('demo-sheet').props.onMoveShouldSetResponder).toBeUndefined();
    });
  });

  describe('focus after closing', () => {
    it('goes to the caller’s target once the sheet has closed, and not on first render', async () => {
      const target = { current: {} as unknown as View };
      const view = await render(<BottomSheet {...props({ returnFocusRef: target })} />);
      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      const events = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
      expect(events.mock.calls.some(([node]) => node === target.current)).toBe(false);

      await view.rerender(<BottomSheet {...props({ visible: false, returnFocusRef: target })} />);
      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(events).toHaveBeenCalledWith(target.current, 'focus');
    });

    it('without a target, focus is left to the platform', async () => {
      const view = await render(<BottomSheet {...props()} />);
      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      jest.mocked(AccessibilityInfo.sendAccessibilityEvent).mockClear();
      await view.rerender(<BottomSheet {...props({ visible: false })} />);
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(AccessibilityInfo.sendAccessibilityEvent).not.toHaveBeenCalled();
    });
  });
});

describe('SheetCloseButton', () => {
  it('is a button named "Close" that closes; its × glyph is not read', async () => {
    const onPress = jest.fn();
    await render(<SheetCloseButton testID="x" onPress={onPress} />);
    const button = screen.getByRole('button', { name: SHEET_COPY.close });
    expect(isHiddenFromAccessibility(screen.getByText('×', { includeHiddenElements: true }))).toBe(true);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is at least 44 × 44', async () => {
    await render(<SheetCloseButton testID="x" onPress={jest.fn()} />);
    expect(screen.getByTestId('x')).toHaveStyle({ width: 44, height: 44 });
  });
});
