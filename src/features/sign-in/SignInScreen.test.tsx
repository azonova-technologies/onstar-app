import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY } from '@/constants/sign-in';
import { signInWithApple } from '@/features/sign-in/apple-auth';
import { continueAsGuest, signInWithGoogle } from '@/features/sign-in/auth-actions';
import { resolvePostSignInRoute } from '@/features/sign-in/resolve-post-sign-in-route';
import { SignInScreen } from '@/features/sign-in/SignInScreen';
import { createQueryClient } from '@/lib/query-client';
import { mockApple } from '@/test-support/expo-apple-authentication-mock';
import type { SignInOutcome } from '@/types/auth';

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    useRouter: () => mockRouter,
    Link: ({ href, children, ...props }: { href: string; children: string; role: 'link' }) => (
      <Text {...props} onPress={() => mockRouter.push(href)}>
        {children}
      </Text>
    ),
  };
});
jest.mock('@/features/sign-in/apple-auth', () => ({ signInWithApple: jest.fn() }));
jest.mock('@/features/sign-in/auth-actions', () => ({
  signInWithGoogle: jest.fn(),
  continueAsGuest: jest.fn(),
}));

jest.mock('@/features/sign-in/resolve-post-sign-in-route', () => ({ resolvePostSignInRoute: jest.fn() }));
const resolveRoute = jest.mocked(resolvePostSignInRoute);
const googleSignIn = jest.mocked(signInWithGoogle);
const guestSignIn = jest.mocked(continueAsGuest);

/** A promise the test resolves by hand, to inspect the in-flight (loading) state. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

/** Production client, minus the 5-minute mutation GC timers that would keep Jest alive. */
function createTestQueryClient() {
  const client = createQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({ ...defaults, mutations: { ...defaults.mutations, gcTime: Infinity } });
  return client;
}

let queryClient = createTestQueryClient();

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <SignInScreen />
    </QueryClientProvider>,
  );
}

describe('SignInScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    queryClient = createTestQueryClient();
    resolveRoute.mockResolvedValue(ROUTES.tastePicker);
  });

  it('launch sign-in: a returning user with saved genres goes Home, not the Taste picker', async () => {
    resolveRoute.mockResolvedValue(ROUTES.home);
    googleSignIn.mockResolvedValue('signed-in');
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home));
    expect(mockRouter.replace).not.toHaveBeenCalledWith(ROUTES.tastePicker);
  });

  it('renders the wireframe 1.3 layout', async () => {
    await renderScreen();

    expect(screen.getByRole('heading', { name: SIGN_IN_COPY.title })).toBeTruthy();
    expect(screen.getByRole('button', { name: SIGN_IN_COPY.back })).toBeTruthy();
    expect(screen.getByRole('button', { name: SIGN_IN_COPY.skip })).toBeEnabled();
    expect(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle })).toBeEnabled();
    expect(screen.getByRole('link', { name: SIGN_IN_COPY.terms })).toBeTruthy();
    expect(screen.getByRole('link', { name: SIGN_IN_COPY.privacy })).toBeTruthy();
  });

  it('goes back to the slides', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.back }));

    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('falls back to Onboarding when there is no history', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.back }));

    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.onboarding);
  });

  it('opens Terms and Privacy', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole('link', { name: SIGN_IN_COPY.terms }));
    await fireEvent.press(screen.getByRole('link', { name: SIGN_IN_COPY.privacy }));

    expect(mockRouter.push).toHaveBeenNthCalledWith(1, ROUTES.terms);
    expect(mockRouter.push).toHaveBeenNthCalledWith(2, ROUTES.privacy);
  });

  it('Google: locks both buttons while pending, then replaces with the Taste picker', async () => {
    const pending = deferred<SignInOutcome>();
    googleSignIn.mockReturnValue(pending.promise);
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));

    // TanStack batches observer updates onto a later tick, so wait for the busy label.
    const busyButton = await screen.findByRole('button', { name: SIGN_IN_COPY.openingGoogle });
    expect(busyButton).toBeDisabled();
    expect(busyButton).toBeBusy();
    expect(screen.getByRole('button', { name: SIGN_IN_COPY.skip })).toBeDisabled();

    await act(async () => pending.resolve('signed-in'));

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.tastePicker));
  });

  it('Google: a cancelled window keeps the user here with no error', async () => {
    googleSignIn.mockResolvedValue('cancelled');
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));

    await waitFor(() => expect(googleSignIn).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle })).toBeEnabled());
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(screen.queryByText(SIGN_IN_COPY.googleError)).toBeNull();
  });

  it('Google: shows an error and re-enables the buttons on failure', async () => {
    googleSignIn.mockRejectedValue(new Error('network'));
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle }));

    expect(await screen.findByText(SIGN_IN_COPY.googleError)).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle })).toBeEnabled());
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('Skip: signs in as a guest and replaces with the Taste picker', async () => {
    guestSignIn.mockResolvedValue();
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.skip }));

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.tastePicker));
    expect(guestSignIn).toHaveBeenCalledTimes(1);
  });

  it('Skip: shows the guest error on failure and clears it on retry', async () => {
    guestSignIn.mockRejectedValueOnce(new Error('anonymous sign-ins are disabled'));
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.skip }));
    expect(await screen.findByText(SIGN_IN_COPY.guestError)).toBeTruthy();

    guestSignIn.mockReturnValueOnce(deferred<void>().promise);
    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.skip }));

    await waitFor(() => expect(screen.queryByText(SIGN_IN_COPY.guestError)).toBeNull());
  });

  it('starts only one sign-in on a double tap', async () => {
    googleSignIn.mockReturnValue(deferred<SignInOutcome>().promise);
    await renderScreen();
    const google = screen.getByRole('button', { name: SIGN_IN_COPY.continueWithGoogle });

    await fireEvent.press(google);
    await fireEvent.press(google);
    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.skip }));

    expect(googleSignIn).toHaveBeenCalledTimes(1);
    expect(guestSignIn).not.toHaveBeenCalled();
  });
});

describe('SignInScreen: Sign in with Apple', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = createTestQueryClient();
    resolveRoute.mockResolvedValue(ROUTES.tastePicker);
  });
  afterEach(() => {
    mockApple.available = false;
  });

  it('offers no Apple button where Apple sign-in is unavailable', async () => {
    await renderScreen();

    expect(screen.queryByTestId('apple-sign-in')).toBeNull();
  });

  it('signs in with Apple and continues to the Taste picker', async () => {
    mockApple.available = true;
    jest.mocked(signInWithApple).mockResolvedValue('signed-in');
    await renderScreen();

    await fireEvent.press(await screen.findByRole('button', { name: 'Continue with Apple' }));

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.tastePicker));
  });

  it('shows its own message when Apple sign-in fails', async () => {
    mockApple.available = true;
    jest.mocked(signInWithApple).mockRejectedValue(new Error('refused'));
    await renderScreen();

    await fireEvent.press(await screen.findByRole('button', { name: 'Continue with Apple' }));

    expect(await screen.findByText(SIGN_IN_COPY.appleError)).toBeTruthy();
  });
});
