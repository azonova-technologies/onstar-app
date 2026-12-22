import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PHONE_COPY } from '@/constants/sign-in';
import { PhoneSignInScreen } from '@/features/sign-in/PhoneSignInScreen';

const mockPush = jest.fn();
const mockRequest = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/features/sign-in/phone-auth', () => ({
  ...jest.requireActual('@/features/sign-in/phone-auth'),
  requestOtp: (...args: unknown[]) => mockRequest(...args),
}));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: {} } }));
jest.mock('@/features/sign-in/auth-actions', () => ({ continueAsGuest: jest.fn() }));

describe('PhoneSignInScreen (R3 step 1)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('Enter pressed twice before the first send returns requests one code', async () => {
    let finish!: () => void;
    mockRequest.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    await render(<PhoneSignInScreen />);
    const input = screen.getByLabelText(PHONE_COPY.label);
    await fireEvent.changeText(input, '9876543210');
    // Both Enters land before React re-renders with `busy`.
    let taps: unknown[] = [];
    await act(async () => {
      taps = [input.props.onSubmitEditing(), input.props.onSubmitEditing()];
    });
    expect(mockRequest).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish();
      await Promise.all(taps);
    });
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('allows a retry after a failed send', async () => {
    mockRequest.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(undefined);
    await render(<PhoneSignInScreen />);
    const input = screen.getByLabelText(PHONE_COPY.label);
    await fireEvent.changeText(input, '9876543210');
    await act(async () => void fireEvent(input, 'submitEditing'));
    expect(screen.getByText(PHONE_COPY.sendError)).toBeTruthy();
    await act(async () => void fireEvent(input, 'submitEditing'));
    expect(mockRequest).toHaveBeenCalledTimes(2);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});
