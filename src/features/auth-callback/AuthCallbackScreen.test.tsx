import { render, screen } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { AUTH_CALLBACK_COPY } from '@/constants/sign-in';
import { AuthCallbackScreen } from '@/features/auth-callback/AuthCallbackScreen';

const mockRouter = { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
// Native / non-popup case: there is no web popup to hand off to.
jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: () => ({ type: 'failed', message: 'not a popup' }),
}));

describe('AuthCallbackScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows a progress message', async () => {
    await render(<AuthCallbackScreen />);

    expect(screen.getByText(AUTH_CALLBACK_COPY.finishing)).toBeTruthy();
  });

  it('steps back to Sign in, which owns the code exchange', async () => {
    await render(<AuthCallbackScreen />);

    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('replaces with Sign in when opened cold', async () => {
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await render(<AuthCallbackScreen />);

    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.signIn);
  });
});
