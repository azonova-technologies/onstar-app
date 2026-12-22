import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY } from '@/constants/sign-in';
import { signInWithGoogle } from '@/features/sign-in/auth-actions';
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

let queryClient = createQueryClient();

async function renderRoute() {
  await render(
    <QueryClientProvider client={queryClient}>
      <SignInRoute />
    </QueryClientProvider>,
  );
}

describe('Sign in opened from Profile (6.1-J)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    mockParams.from = 'profile';
    queryClient = createQueryClient();
    const defaults = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({ ...defaults, mutations: { ...defaults.mutations, gcTime: Infinity } });
  });

  it('hides Skip, since a guest already has an account', async () => {
    await renderRoute();
    expect(screen.getByRole('heading', { name: SIGN_IN_COPY.title })).toBeTruthy();
    expect(screen.queryByRole('button', { name: SIGN_IN_COPY.skip })).toBeNull();
    expect(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle })).toBeTruthy();
  });

  it('returns to Profile after Google, not the Taste picker', async () => {
    googleSignIn.mockResolvedValue('signed-in');
    await renderRoute();
    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(mockRouter.replace).not.toHaveBeenCalledWith(ROUTES.tastePicker);
  });

  it('with nothing behind (opened by URL), success and Back both land on Profile', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    googleSignIn.mockResolvedValue('signed-in');
    await renderRoute();
    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile));

    mockRouter.replace.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.back }));
    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile);
  });

  it('first launch (no `from`) is unchanged: Skip shows and success opens the Taste picker', async () => {
    delete mockParams.from;
    googleSignIn.mockResolvedValue('signed-in');
    await renderRoute();
    expect(screen.getByRole('button', { name: SIGN_IN_COPY.skip })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.tastePicker));
  });
});
