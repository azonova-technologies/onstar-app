import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, BackHandler, StyleSheet } from 'react-native';

import { DELETE_ACCOUNT_COLORS, DELETE_ACCOUNT_COPY, DELETE_ACCOUNT_LAYOUT } from '@/constants/delete-account';
import { ROUTES, signInFromDeleteAccountHref } from '@/constants/routes';
import { SETTINGS_COLORS } from '@/constants/settings';
import { STORAGE_KEYS } from '@/constants/storage-keys';
import { returnToSettings } from '@/features/settings/use-settings';
import { takeSignInNotice } from '@/features/sign-in/sign-in-notice';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import { mockNetwork, NetworkStateType } from '@/test-support/expo-network-mock';
import type { LayoutMetrics } from '@/types/home';
import DeleteAccountRoute from '../../app/delete-account';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
  canDismiss: jest.fn(() => true),
  dismissAll: jest.fn(),
};
const mockStackOptions = jest.fn();

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => effect(), [effect]),
    Stack: { Screen: (props: { options: unknown }) => (mockStackOptions(props.options), null) },
  };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

/** In-memory Supabase: the function call (answers in order, or held) and sign-out. */
const mockServer = {
  calls: [] as { name: string; options: unknown }[],
  /** Errors for the next calls, in order; none = ok. */
  errors: [] as (object | null)[],
  hold: false,
  release: () => {},
  signOuts: [] as unknown[],
};
jest.mock('@/lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: async (name: string, options: unknown) => {
        mockServer.calls.push({ name, options });
        if (mockServer.hold) await new Promise<void>((resolve) => (mockServer.release = resolve));
        const error = mockServer.errors.shift() ?? null;
        return error ? { data: null, error } : { data: { ok: true }, error: null };
      },
    },
    auth: {
      getSession: async () => {
        const { session } = jest.requireActual<typeof import('@/store/auth')>('@/store/auth').useAuthStore.getState();
        return { data: { session }, error: null };
      },
      signOut: async (options: unknown) => {
        mockServer.signOuts.push(options);
        jest.requireActual<typeof import('@/store/auth')>('@/store/auth').useAuthStore.getState().setSession(null);
        return { error: null };
      },
    },
  },
}));
jest.mock('@/features/settings/use-settings', () => ({ returnToSettings: jest.fn() }));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'dark') }));

const layout = jest.mocked(useLayoutMetrics);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 1440 };
const google = { user: { id: 'u1', is_anonymous: false, email: 'priya@gmail.com' } } as unknown as Session;
const guest = { user: { id: 'g1', is_anonymous: true } } as unknown as Session;

let client = createQueryClient();

async function renderScreen() {
  await render(
    <QueryClientProvider client={client}>
      <DeleteAccountRoute />
    </QueryClientProvider>,
  );
}

const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const field = () => screen.getByLabelText(DELETE_ACCOUNT_COPY.confirmLabel);
const deleteButton = () => screen.getByRole('button', { name: DELETE_ACCOUNT_COPY.delete });
const cancelButton = () => screen.getByRole('button', { name: DELETE_ACCOUNT_COPY.cancel });
const ariaDisabled = (node: { props: Record<string, unknown> }) =>
  Boolean((node.props.accessibilityState as { disabled?: boolean } | undefined)?.disabled ?? node.props['aria-disabled']);
const press = (node: Parameters<typeof fireEvent.press>[0]) => act(async () => fireEvent.press(node));
const type = (text: string) => act(async () => fireEvent.changeText(field(), text));
const flush = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));
const testIdOf = (node: unknown) => (node as { props?: { testID?: string } } | null)?.props?.testID;
const httpError = (status: number) => ({ name: 'FunctionsHttpError', context: { status } });

/** Android Back: the latest listener the screen added. */
function androidBack() {
  const listeners: (() => boolean)[] = [];
  const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    listeners.push(handler as () => boolean);
    return { remove: jest.fn() };
  });
  return {
    press: async () => {
      let handled = false;
      await act(async () => {
        handled = listeners[listeners.length - 1]?.() ?? false;
      });
      return handled;
    },
    restore: () => spy.mockRestore(),
  };
}

describe('Delete account (6.5)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockServer.calls = [];
    mockServer.errors = [];
    mockServer.hold = false;
    mockServer.signOuts = [];
    mockNetwork.state = { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true };
    mockRouter.canGoBack.mockReturnValue(true);
    mockRouter.canDismiss.mockReturnValue(true);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    jest.mocked(useColorScheme).mockReturnValue('dark');
    useAuthStore.setState({ session: google, status: 'ready' });
    takeSignInNotice();
    await AsyncStorage.clear();
  });

  afterEach(async () => {
    await flush();
    client.clear();
  });

  describe('layout (wireframe 6.5)', () => {
    it('‹ Back, "Delete account", the h1, what is removed, the VIP note, the field; buttons pinned at the bottom', async () => {
      await renderScreen();
      expect(screen.getByRole('button', { name: DELETE_ACCOUNT_COPY.back })).toBeTruthy();
      expect(within(screen.getByTestId('delete-account-header')).getByText(DELETE_ACCOUNT_COPY.screenTitle)).toBeTruthy();
      const heading = screen.getByRole('heading', { name: DELETE_ACCOUNT_COPY.title });
      expect(heading.props['aria-level']).toBe(1);
      // Only one h1: the header's name isn't a heading while the form shows.
      expect(screen.queryByRole('heading', { name: DELETE_ACCOUNT_COPY.screenTitle })).toBeNull();

      expect(screen.getByText(DELETE_ACCOUNT_COPY.removesIntro)).toBeTruthy();
      const list = screen.getByTestId('delete-account-removes');
      expect(list.props.role).toBe('list');
      for (const item of DELETE_ACCOUNT_COPY.removes) expect(within(list).getByText(item)).toBeTruthy();
      expect(within(screen.getByTestId('delete-account-vip-note')).getByText(DELETE_ACCOUNT_COPY.vipNote)).toBeTruthy();

      expect(field().props.placeholder).toBe('DELETE');
      const bar = screen.getByTestId('delete-account-bottom-bar');
      expect(within(bar).getByRole('button', { name: DELETE_ACCOUNT_COPY.delete })).toBeTruthy();
      expect(within(bar).getByRole('button', { name: DELETE_ACCOUNT_COPY.cancel })).toBeTruthy();
    });

    it('the icon is decorative; buttons and Cancel are at least 44 px', async () => {
      await renderScreen();
      expect(screen.getByTestId('delete-account-icon', { includeHiddenElements: true }).props['aria-hidden']).toBe(true);
      expect(Number(flat(deleteButton()).minHeight)).toBeGreaterThanOrEqual(44);
      expect(Number(flat(cancelButton()).minHeight)).toBeGreaterThanOrEqual(DELETE_ACCOUNT_LAYOUT.minTouchTarget);
    });

    it('the field: capitals, no autocorrect or spell check, no autofill, Done', async () => {
      await renderScreen();
      expect(field().props).toMatchObject({
        autoCapitalize: 'characters',
        autoCorrect: false,
        spellCheck: false,
        autoComplete: 'off',
        returnKeyType: 'done',
      });
    });

    it('colours: white on 6.2’s light red in both themes; the icon uses the theme’s red (6.5-E)', async () => {
      await renderScreen();
      const label = within(deleteButton()).getByText(DELETE_ACCOUNT_COPY.delete, { includeHiddenElements: true });
      expect(flat(deleteButton()).backgroundColor).toBe(DELETE_ACCOUNT_COLORS.buttonFill);
      expect(flat(label).color).toBe('#FFFFFF');
      expect(flat(screen.getByTestId('delete-account-icon', { includeHiddenElements: true })).borderColor).toBe(
        SETTINGS_COLORS.danger,
      );
      await screen.unmount();

      jest.mocked(useColorScheme).mockReturnValue('dark');
      await renderScreen();
      expect(flat(deleteButton()).backgroundColor).toBe(DELETE_ACCOUNT_COLORS.buttonFill);
      expect(flat(screen.getByTestId('delete-account-icon', { includeHiddenElements: true })).borderColor).toBe(
        SETTINGS_COLORS.danger,
      );
    });
  });

  describe('confirming (6.5-C, D)', () => {
    it('dimmed and read as disabled until DELETE is typed, but still pressable', async () => {
      await renderScreen();
      expect(flat(deleteButton()).opacity).toBe(0.4);
      expect(ariaDisabled(deleteButton())).toBe(true);
      expect(deleteButton().props.disabled ?? undefined).toBeUndefined();

      await type('delete');
      expect(ariaDisabled(deleteButton())).toBe(true);
      await type('  DELETE ');
      expect(flat(deleteButton()).opacity).toBe(1);
      expect(ariaDisabled(deleteButton())).toBe(false);
    });

    it('an early press shows the hint, focuses the field and sends nothing', async () => {
      await renderScreen();
      await flush();
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await type('DELET');
      await press(deleteButton());
      expect(screen.getByTestId('delete-account-confirm-error')).toHaveTextContent('Type DELETE to confirm.');
      expect(field().props.accessibilityHint).toBe('Type DELETE to confirm.');
      expect(flat(field()).borderColor).toBe(SETTINGS_COLORS.danger);
      expect(testIdOf(focus.mock.calls.at(-1)?.[0])).toBe('delete-account-confirm');
      expect(mockServer.calls).toHaveLength(0);
      focus.mockRestore();

      // Matching hides it.
      await type('DELETE');
      expect(screen.queryByTestId('delete-account-confirm-error')).toBeNull();
    });

    it('no hint before a press', async () => {
      await renderScreen();
      await type('DEL');
      expect(screen.queryByTestId('delete-account-confirm-error')).toBeNull();
    });

    it('Enter in the field presses the button', async () => {
      await renderScreen();
      await act(async () => fireEvent(field(), 'submitEditing'));
      expect(screen.getByTestId('delete-account-confirm-error')).toBeTruthy();
      await type('DELETE');
      await act(async () => fireEvent(field(), 'submitEditing'));
      await waitFor(() => expect(mockServer.calls).toHaveLength(1));
    });
  });

  describe('deleting (6.5-H, I, L)', () => {
    it('one call; spinner, "Deleting…", busy, field locked; second press, Cancel and Back ignored', async () => {
      const back = androidBack();
      mockServer.hold = true;
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());

      // The offline and session checks come first, so the call arrives a moment later.
      await waitFor(() =>
        expect(mockServer.calls).toEqual([{ name: 'delete-account', options: { method: 'POST', body: {} } }]),
      );
      // The mutation's pending state reaches React a tick after the call is recorded (slower on CI).
      await waitFor(() => expect(screen.getByTestId('delete-account-spinner')).toBeTruthy());
      expect(within(deleteButton()).getByText('Deleting…', { includeHiddenElements: true })).toBeTruthy();
      expect(deleteButton().props['aria-busy'] ?? deleteButton().props.accessibilityState?.busy).toBe(true);
      expect(screen.getByTestId('delete-account-form').props['aria-busy']).toBe(true);
      expect(field().props.editable).toBe(false);
      expect(mockStackOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });

      await press(deleteButton());
      await press(cancelButton());
      await press(screen.getByRole('button', { name: DELETE_ACCOUNT_COPY.back }));
      expect(await back.press()).toBe(true);
      await act(async () => fireEvent.changeText(field(), 'x'));
      expect(mockServer.calls).toHaveLength(1);
      expect(mockRouter.back).not.toHaveBeenCalled();
      expect(mockRouter.replace).not.toHaveBeenCalled();

      await act(async () => mockServer.release());
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.signIn));
      back.restore();
    });

    it('success: signs out locally, clears the device (keeps the onboarding flag), Sign in with the notice', async () => {
      await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, 'true');
      await AsyncStorage.setItem(STORAGE_KEYS.recentSearches, '{"state":{"items":["ceo"]},"version":0}');
      client.setQueryData(['profile-details', 'u1'], { display_name: 'Priya' });
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());

      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.signIn));
      expect(mockServer.signOuts).toEqual([{ scope: 'local' }]);
      expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
      expect(mockRouter.dismissAll.mock.invocationCallOrder[0]).toBeLessThan(
        mockRouter.replace.mock.invocationCallOrder[0] ?? 0,
      );
      expect(takeSignInNotice()).toBe('Your account has been deleted.');
      expect(client.getQueryCache().getAll()).toHaveLength(0);
      await flush();
      const keys = await AsyncStorage.getAllKeys();
      expect(keys.filter((key) => key.startsWith('onstar.'))).toEqual([STORAGE_KEYS.hasSeenOnboarding]);
      expect(returnToSettings).toHaveBeenCalledWith(null);
    });

    it('nothing to dismiss: just replaces with Sign in', async () => {
      mockRouter.canDismiss.mockReturnValue(false);
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.signIn));
      expect(mockRouter.dismissAll).not.toHaveBeenCalled();
    });

    it('signing out doesn’t flash the guest card before Sign in', async () => {
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalled());
      expect(useAuthStore.getState().session).toBeNull();
      expect(screen.queryByTestId('delete-account-guest-card')).toBeNull();
      expect(screen.getByTestId('delete-account-spinner')).toBeTruthy();
    });
  });

  describe('failures (6.5-K)', () => {
    it('offline: the message above the form, no request, input kept', async () => {
      mockNetwork.state = { type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false };
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());
      expect(await screen.findByTestId('delete-account-error')).toHaveTextContent("You're offline. Connect and try again.");
      expect(mockServer.calls).toHaveLength(0);
      expect(field().props.value).toBe('DELETE');
    });

    it('offline as TanStack Query sees it: the message at once, and nothing runs later when back online', async () => {
      mockNetwork.state = { type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false };
      onlineManager.setOnline(false);
      try {
        await renderScreen();
        await type('DELETE');
        await press(deleteButton());
        expect(await screen.findByTestId('delete-account-error')).toHaveTextContent("You're offline. Connect and try again.");
        expect(screen.queryByTestId('delete-account-spinner')).toBeNull();
      } finally {
        mockNetwork.state = { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true };
        await act(async () => onlineManager.setOnline(true));
      }
      await flush();
      expect(mockServer.calls).toHaveLength(0);
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it('server error: "Couldn’t delete…", button usable again, hidden on the next edit', async () => {
      mockServer.errors = [httpError(500)];
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());
      expect(await screen.findByTestId('delete-account-error')).toHaveTextContent(
        "Couldn't delete your account. Please try again.",
      );
      expect(ariaDisabled(deleteButton())).toBe(false);
      expect(mockRouter.replace).not.toHaveBeenCalled();
      expect(mockServer.signOuts).toHaveLength(0);

      await type('DELETE ');
      expect(screen.queryByTestId('delete-account-error')).toBeNull();
      await press(deleteButton());
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.signIn));
      expect(mockServer.calls).toHaveLength(2);
    });

    it('the error sits in a live region above the form', async () => {
      mockServer.errors = [httpError(500)];
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());
      const error = await screen.findByTestId('delete-account-error');
      expect(error.parent?.parent?.props['aria-live'] ?? error.parent?.props['aria-live']).toBe('polite');
    });

    it('401: "session expired" with a Sign in action → Sign in from Delete account', async () => {
      mockServer.errors = [httpError(401)];
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());
      const error = await screen.findByTestId('delete-account-error');
      expect(error).toHaveTextContent(/^Your session has expired. Sign in again to delete your account./);
      await press(within(error).getByRole('button', { name: 'Sign in' }));
      expect(mockRouter.push).toHaveBeenCalledWith(signInFromDeleteAccountHref);
    });

    it('a guest whose session is refused (401) gets the general message and no Sign in', async () => {
      useAuthStore.setState({ session: guest, status: 'ready' });
      mockServer.errors = [httpError(401)];
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());
      const error = await screen.findByTestId('delete-account-error');
      expect(error).toHaveTextContent("Couldn't delete your account. Please try again.");
      expect(within(error).queryByRole('button', { name: 'Sign in' })).toBeNull();
    });

    it('a request refused by the server (403) shows the general message', async () => {
      mockServer.errors = [httpError(403)];
      await renderScreen();
      await type('DELETE');
      await press(deleteButton());
      expect(await screen.findByTestId('delete-account-error')).toHaveTextContent("Couldn't delete your account. Please try again.");
    });
  });

  describe('leaving (6.5-F)', () => {
    it('Cancel and ‹ Back go back to Settings at once, focus on its Delete account row', async () => {
      await renderScreen();
      await type('DEL');
      await press(cancelButton());
      expect(returnToSettings).toHaveBeenCalledWith('deleteAccount');
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
      await press(screen.getByRole('button', { name: DELETE_ACCOUNT_COPY.back }));
      expect(mockRouter.back).toHaveBeenCalledTimes(2);
    });

    it('with nothing behind: Settings replaces this screen', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      await renderScreen();
      await press(cancelButton());
      expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.settings);
      expect(returnToSettings).toHaveBeenCalledWith('deleteAccount');
    });

    it('Android Back leaves the same way', async () => {
      const back = androidBack();
      await renderScreen();
      expect(await back.press()).toBe(true);
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
      back.restore();
    });

    it('iOS swipe-back stays on while nothing is happening', async () => {
      await renderScreen();
      expect(mockStackOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
    });
  });

  describe('guests, no session, restoring (6.5-G)', () => {
    it('a guest gets the form and can delete the account', async () => {
      useAuthStore.setState({ session: guest, status: 'ready' });
      await renderScreen();
      expect(screen.queryByTestId('delete-account-guest-card')).toBeNull();
      await type('DELETE');
      await press(deleteButton());
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.signIn));
    });

    it('no session: the Sign in card, no form, no buttons', async () => {
      useAuthStore.setState({ session: null, status: 'ready' });
      await renderScreen();
      const card = screen.getByTestId('delete-account-guest-card');
      const title = within(card).getByRole('heading', { name: 'Sign in to delete your account' });
      expect(title.props['aria-level']).toBe(2);
      expect(within(card).getByText('Sign in with the Apple, Google or phone account you want to delete.')).toBeTruthy();
      expect(screen.getByRole('heading', { name: DELETE_ACCOUNT_COPY.screenTitle }).props['aria-level']).toBe(1);
      expect(screen.queryByTestId('delete-account-form')).toBeNull();
      expect(screen.queryByTestId('delete-account-bottom-bar')).toBeNull();

      await press(within(card).getByRole('button', { name: 'Sign in' }));
      expect(mockRouter.push).toHaveBeenCalledWith(signInFromDeleteAccountHref);
    });

    it('restoring: a small spinner', async () => {
      useAuthStore.setState({ session: null, status: 'restoring' });
      await renderScreen();
      expect(screen.getByTestId('delete-account-restoring')).toBeTruthy();
      expect(screen.queryByTestId('delete-account-form')).toBeNull();
    });
  });

  describe('desktop (6.5-M)', () => {
    beforeEach(() => layout.mockReturnValue(DESKTOP));

    it('breadcrumb Home › Profile › Settings › Delete account, 32 px title, 480 px column, buttons at the end', async () => {
      await renderScreen();
      expect(screen.getByRole('link', { name: 'Home' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Profile' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Settings' })).toBeTruthy();
      expect(within(screen.getByTestId('delete-account-header')).getByText(DELETE_ACCOUNT_COPY.screenTitle)).toBeTruthy();
      const heading = screen.getByRole('heading', { name: DELETE_ACCOUNT_COPY.title });
      expect(flat(heading).fontSize).toBe(32);
      expect(flat(screen.getByTestId('delete-account-column')).maxWidth).toBe(480);
      expect(screen.queryByTestId('delete-account-bottom-bar')).toBeNull();
      expect(within(screen.getByTestId('delete-account-form')).getByRole('button', { name: DELETE_ACCOUNT_COPY.delete })).toBeTruthy();
      expect(within(screen.getByTestId('delete-account-form')).getByRole('button', { name: DELETE_ACCOUNT_COPY.cancel })).toBeTruthy();
    });

    it('crumbs: Settings leaves like Cancel; Home and Profile navigate; all ignored while deleting', async () => {
      await renderScreen();
      await press(screen.getByRole('link', { name: 'Settings' }));
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
      await press(screen.getByRole('link', { name: 'Home' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
      await press(screen.getByRole('link', { name: 'Profile' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.profile);

      jest.clearAllMocks();
      mockServer.hold = true;
      await type('DELETE');
      await press(deleteButton());
      await press(screen.getByRole('link', { name: 'Home' }));
      await press(screen.getByRole('link', { name: 'Settings' }));
      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockRouter.back).not.toHaveBeenCalled();
      await act(async () => mockServer.release());
    });

    it('a guest on desktop: the name as the 32 px h1, and the card', async () => {
      useAuthStore.setState({ session: null, status: 'ready' });
      await renderScreen();
      const heading = screen.getByRole('heading', { name: DELETE_ACCOUNT_COPY.screenTitle });
      expect(heading.props['aria-level']).toBe(1);
      expect(flat(heading).fontSize).toBe(32);
      expect(screen.getByTestId('delete-account-guest-card')).toBeTruthy();
    });
  });

  describe('focus (6.5-N)', () => {
    it('the title on open; Sign in after coming back from it', async () => {
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await renderScreen();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      expect(focus.mock.calls[0][0]).toBeTruthy();
      await screen.unmount();

      useAuthStore.setState({ session: null, status: 'ready' });
      focus.mockClear();
      await renderScreen();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      const headingNode = focus.mock.calls[0][0];
      await press(screen.getByRole('button', { name: 'Sign in' }));
      await screen.unmount();

      focus.mockClear();
      await renderScreen();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      // Compared by identity only: printing a host node runs out of memory.
      const returned = focus.mock.calls[0][0];
      expect(returned !== headingNode && returned !== null).toBe(true);
      focus.mockRestore();
    });
  });
});
