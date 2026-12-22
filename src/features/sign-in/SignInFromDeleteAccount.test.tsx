import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { DELETE_ACCOUNT_COPY } from '@/constants/delete-account';
import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY } from '@/constants/sign-in';
import { continueAsGuest, signInWithGoogle } from '@/features/sign-in/auth-actions';
import { showOnSignIn, takeSignInNotice } from '@/features/sign-in/sign-in-notice';
import { createQueryClient } from '@/lib/query-client';
import SignInRoute from '../../app/sign-in';

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
const mockParams: { from?: string } = {};

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParams,
    Link: ({ href, children, ...props }: { href: string; children: string; role: 'link' }) => (
      <Text {...props} onPress={() => mockRouter.push(href)}>
        {children}
      </Text>
    ),
  };
});
jest.mock('@/features/sign-in/resolve-post-sign-in-route', () => ({
  resolvePostSignInRoute: jest.fn(async () => '/taste-picker'),
}));
jest.mock('@/features/sign-in/apple-auth', () => ({ signInWithApple: jest.fn() }));
jest.mock('@/features/sign-in/auth-actions', () => ({
  signInWithGoogle: jest.fn(),
  continueAsGuest: jest.fn(),
}));

const googleSignIn = jest.mocked(signInWithGoogle);
const guestSignIn = jest.mocked(continueAsGuest);

let queryClient = createQueryClient();

async function renderRoute() {
  await render(
    <QueryClientProvider client={queryClient}>
      <SignInRoute />
    </QueryClientProvider>,
  );
}

describe('Sign in and Delete account (6.5-G, L)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    mockParams.from = undefined;
    takeSignInNotice();
    queryClient = createQueryClient();
    const defaults = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({ ...defaults, mutations: { ...defaults.mutations, gcTime: Infinity } });
  });

  describe('opened from Delete account (?from=delete-account)', () => {
    beforeEach(() => {
      mockParams.from = 'delete-account';
    });

    it('hides Skip and goes back to Delete account after Google', async () => {
      googleSignIn.mockResolvedValue('signed-in');
      await renderRoute();
      expect(screen.queryByRole('button', { name: SIGN_IN_COPY.skip })).toBeNull();
      await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
      expect(mockRouter.replace).not.toHaveBeenCalledWith(ROUTES.tastePicker);
    });

    it('with nothing behind, success and Back both land on Delete account', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      googleSignIn.mockResolvedValue('signed-in');
      await renderRoute();
      await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.deleteAccount));

      mockRouter.replace.mockClear();
      await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.back }));
      expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.deleteAccount);
    });
  });

  describe('after the account was deleted', () => {
    it('shows "Your account has been deleted." and announces it once, with Skip still there', async () => {
      showOnSignIn(DELETE_ACCOUNT_COPY.deleted);
      await renderRoute();
      expect(screen.getByTestId('sign-in-notice')).toHaveTextContent('Your account has been deleted.');
      expect(await screen.findByTestId('toast-live-region')).toHaveTextContent('Your account has been deleted.');
      expect(screen.getByRole('button', { name: SIGN_IN_COPY.skip })).toBeTruthy();
      // Used up: a later Sign in (or a refresh) doesn't show it again.
      expect(takeSignInNotice()).toBeNull();
      await screen.unmount();
      await renderRoute();
      expect(screen.queryByTestId('sign-in-notice')).toBeNull();
    });

    it('Skip still works as a guest, and hides the notice', async () => {
      guestSignIn.mockResolvedValue(undefined as never);
      showOnSignIn(DELETE_ACCOUNT_COPY.deleted);
      await renderRoute();
      await act(async () => fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.skip })));
      expect(screen.queryByTestId('sign-in-notice')).toBeNull();
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.tastePicker));
    });

    it('Continue with Google hides the notice', async () => {
      googleSignIn.mockResolvedValue('cancelled');
      showOnSignIn(DELETE_ACCOUNT_COPY.deleted);
      await renderRoute();
      await act(async () =>
        fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle })),
      );
      expect(screen.queryByTestId('sign-in-notice')).toBeNull();
    });

    it('no notice by default', async () => {
      await renderRoute();
      expect(screen.queryByTestId('sign-in-notice')).toBeNull();
    });
  });
});
