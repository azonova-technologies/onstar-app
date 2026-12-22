import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { PHONE_COPY } from '@/constants/sign-in';
import { OtpScreen } from '@/features/sign-in/OtpScreen';
import { OtpError, RESEND_SECONDS } from '@/features/sign-in/phone-auth';

const mockReplace = jest.fn();
const mockVerify = jest.fn();
const mockRequest = jest.fn();
const mockResolveRoute = jest.fn();

let mockParams: { phone?: string } = { phone: '+919876543210' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, back: jest.fn(), canGoBack: () => true, push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/features/sign-in/phone-auth', () => ({
  ...jest.requireActual('@/features/sign-in/phone-auth'),
  verifyOtp: (...args: unknown[]) => mockVerify(...args),
  requestOtp: (...args: unknown[]) => mockRequest(...args),
}));
jest.mock('@/features/sign-in/resolve-post-sign-in-route', () => ({
  resolvePostSignInRoute: () => mockResolveRoute(),
}));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: {} } }));
jest.mock('@/features/sign-in/auth-actions', () => ({ continueAsGuest: jest.fn() }));

describe('OtpScreen (R3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = { phone: '+919876543210' };
    mockResolveRoute.mockResolvedValue('/taste-picker');
  });

  it('shows the number, verifies a full code and continues to the taste picker', async () => {
    mockVerify.mockResolvedValue(undefined);
    await render(<OtpScreen />);
    expect(screen.getByText(PHONE_COPY.otpBody('+91 98765 43210'))).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(PHONE_COPY.otpLabel), '123456');
    expect(mockVerify).toHaveBeenCalledWith('+919876543210', '123456');
    await act(async () => {});
    expect(mockReplace).toHaveBeenCalled();
  });

  it('sends a returning user (profile already has genres) Home instead of the taste picker', async () => {
    mockVerify.mockResolvedValue(undefined);
    mockResolveRoute.mockResolvedValue('/home');
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(PHONE_COPY.otpLabel), '123456');
    await act(async () => {});
    expect(mockReplace).toHaveBeenCalledWith('/home');
  });

  it('shows the invalid-code error and stays', async () => {
    mockVerify.mockRejectedValue(new OtpError('invalid'));
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(PHONE_COPY.otpLabel), '000000');
    await act(async () => {});
    expect(screen.getByText(PHONE_COPY.invalidCode)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('counts down before Resend works, then requests a new code', async () => {
    jest.useFakeTimers();
    try {
      mockRequest.mockResolvedValue(undefined);
      await render(<OtpScreen />);
      expect(screen.getByRole('button', { name: PHONE_COPY.resendIn(RESEND_SECONDS) })).toBeDisabled();
      for (let i = 0; i < RESEND_SECONDS; i += 1) await act(async () => void jest.advanceTimersByTime(1000));
      await fireEvent.press(screen.getByRole('button', { name: PHONE_COPY.resend }));
      expect(mockRequest).toHaveBeenCalledWith('+919876543210');
      await act(async () => {});
      expect(screen.getByText(PHONE_COPY.resent)).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('without a phone it sends the user back to the phone screen and never verifies', async () => {
    mockParams = {};
    await render(<OtpScreen />);
    await act(async () => {});
    expect(mockReplace).toHaveBeenCalledWith(ROUTES.signInPhone);
    await fireEvent.changeText(screen.getByLabelText(PHONE_COPY.otpLabel), '123456');
    expect(mockVerify).not.toHaveBeenCalled();
  });

  it('shows the generic verify error (not "invalid code") for a non-code failure', async () => {
    mockVerify.mockRejectedValue(new OtpError('failed'));
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(PHONE_COPY.otpLabel), '123456');
    await act(async () => {});
    expect(screen.getByText(PHONE_COPY.verifyError)).toBeTruthy();
    expect(screen.queryByText(PHONE_COPY.invalidCode)).toBeNull();
  });

  // Last in the file: pressing without awaiting overlaps RNTL's act() calls, which would disturb later tests.
  it('a double-tap on Resend sends one code while the request is in flight', async () => {
    jest.useFakeTimers();
    try {
      let finish!: () => void;
      mockRequest.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
      await render(<OtpScreen />);
      for (let i = 0; i < RESEND_SECONDS; i += 1) await act(async () => void jest.advanceTimersByTime(1000));
      const resend = screen.getByRole('button', { name: PHONE_COPY.resend });
      // Not awaited: the handler's promise stays pending until `finish`.
      const taps = [fireEvent.press(resend), fireEvent.press(resend)];
      expect(mockRequest).toHaveBeenCalledTimes(1);
      await act(async () => finish());
      await Promise.all(taps);
      expect(screen.getByText(PHONE_COPY.resent)).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});
