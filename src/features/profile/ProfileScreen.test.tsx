import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { PROFILE_COPY, PROFILE_LAYOUT } from '@/constants/profile-screen';
import { ROUTES, signInFromProfileHref, tastePickerEditHref } from '@/constants/routes';
import { Colors } from '@/constants/theme';
import { MOCK_SAVED_SERIES } from '@/data/mock-my-list';
import { sampleNotifications } from '@/data/mock-notifications';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useNotificationsStore } from '@/features/notifications/notifications-store';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { profilePreferencesQueryKey } from '@/lib/profile-preferences';
import { createQueryClient } from '@/lib/query-client';
import { shareLink } from '@/lib/share-link';
import { useAuthStore } from '@/store/auth';
import type { LayoutMetrics } from '@/types/home';
import type { LanguageId } from '@/types/taste-picker';
import ProfileRoute from '../../app/(tabs)/profile';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => effect(), [effect]),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/share-link', () => ({
  appLinkUrl: (path: string) => `onstar://${path.replace(/^\//, '')}`,
  shareLink: jest.fn(),
}));
jest.mock('@/hooks/use-layout-metrics', () => ({ ...jest.requireActual('@/hooks/use-layout-metrics'), useLayoutMetrics: jest.fn() }));
// Desktop Profile opens over Home; Home itself has its own tests.
jest.mock('@/features/home/HomeScreen', () => ({ HomeScreen: () => null }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'dark') }));

const layout = jest.mocked(useLayoutMetrics);
const share = jest.mocked(shareLink);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };
const SAMPLE_IDS = Object.fromEntries(Object.keys(MOCK_SAVED_SERIES).map((id) => [id, true as const]));
const USER_ID = 'user-1';

const googleUser = (metadata: Record<string, unknown> = { full_name: 'Priya Sharma' }) =>
  ({
    user: { id: USER_ID, is_anonymous: false, email: 'priya@gmail.com', user_metadata: metadata },
  }) as unknown as Session;
const guestUser = { user: { id: USER_ID, is_anonymous: true, user_metadata: {} } } as unknown as Session;

let client = createQueryClient();
const wrap = (node: React.ReactNode) => <QueryClientProvider client={client}>{node}</QueryClientProvider>;

const setLanguages = (languages: LanguageId[]) =>
  client.setQueryData(profilePreferencesQueryKey(USER_ID), { genres: ['romance', 'family', 'comedy'], languages });

async function renderScreen(node: React.ReactNode = <ProfileScreen />) {
  await render(wrap(node));
  await screen.findByTestId('profile-rows');
}

const row = (id: string) => screen.getByTestId(`profile-row-${id}`);
const nameOf = (node: { props: Record<string, unknown> }) => (node.props['aria-label'] ?? node.props.accessibilityLabel) as string;
const roleOf = (node: { props: Record<string, unknown> }) => (node.props.role ?? node.props.accessibilityRole) as string;
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const live = () => screen.getByTestId('toast-live-region');
/** RNTL can't filter by level, so check `aria-level` on the heading it finds. */
const heading = (name: string, level: number) => {
  const node = screen.getByRole('heading', { name });
  expect(node.props['aria-level']).toBe(level);
  return node;
};

describe('Profile (6.1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    useSavesStore.setState({ savedIds: { ...SAMPLE_IDS }, savedMeta: { ...MOCK_SAVED_SERIES } });
    useNotificationsStore.setState({ items: sampleNotifications(), retiredIds: [] });
    useAuthStore.setState({ session: googleUser(), status: 'ready' });
    setLanguages(['hindi', 'english']);
    jest.mocked(useColorScheme).mockReturnValue('dark');
  });

  afterEach(async () => {
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    client.clear();
  });

  describe('header', () => {
    it('"Profile" level 1, the bell with its unread count, and Settings', async () => {
      await renderScreen();
      heading(PROFILE_COPY.title, 1);
      // The count appears once stored notifications load, which can be after the first render.
      expect(await screen.findByRole('button', { name: 'Notifications, 1 unread' })).toBeTruthy();
      expect(screen.getByTestId('notification-bell-badge', { includeHiddenElements: true })).toBeTruthy();
      expect(screen.getByRole('button', { name: PROFILE_COPY.settings })).toBeTruthy();
    });

    it('the bell opens Notifications; Settings opens its stub', async () => {
      await renderScreen();
      await fireEvent.press(screen.getByTestId('notification-bell'));
      expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.notifications);
      await fireEvent.press(screen.getByRole('button', { name: PROFILE_COPY.settings }));
      expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.settings);
    });

    it('the bell and Settings are 44 × 44', async () => {
      await renderScreen();
      expect(flat(screen.getByTestId('profile-settings'))).toMatchObject({ width: 44, height: 44 });
      expect(flat(screen.getByTestId('notification-bell'))).toMatchObject({ width: 44, height: 44 });
    });
  });

  describe('signed in', () => {
    it('name, email (no phone number) and Edit', async () => {
      await renderScreen();
      expect(screen.getByTestId('profile-name').props.children).toBe('Priya Sharma');
      expect(screen.getByTestId('profile-email').props.children).toBe('priya@gmail.com');
      expect(screen.queryByText(/\+91/)).toBeNull();
      expect(screen.queryByTestId('profile-guest-card')).toBeNull();
      const edit = screen.getByRole('button', { name: PROFILE_COPY.editLabel });
      expect(flat(edit).minHeight).toBeGreaterThanOrEqual(44);
      await fireEvent.press(edit);
      expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.editProfile);
    });

    it('initials when Google sent no photo; hidden from screen readers', async () => {
      await renderScreen();
      const initials = screen.getByTestId('profile-initials', { includeHiddenElements: true });
      expect(within(initials).getByText('PS', { includeHiddenElements: true })).toBeTruthy();
      expect(screen.queryByTestId('profile-photo')).toBeNull();
    });

    it('the Google photo, named "Profile photo"; initials if it fails to load', async () => {
      useAuthStore.setState({ session: googleUser({ full_name: 'Priya Sharma', avatar_url: 'https://lh3.example/p.jpg' }) });
      await renderScreen();
      const photo = screen.getByRole('image', { name: PROFILE_COPY.photoLabel });
      expect(photo).toBeTruthy();
      await fireEvent(screen.getByTestId('profile-photo-image'), 'error', { nativeEvent: { error: 'gone' } });
      expect(screen.queryByTestId('profile-photo')).toBeNull();
      expect(screen.getByTestId('profile-initials', { includeHiddenElements: true })).toBeTruthy();
    });

    it('no Google name: the email on the name line and no second line', async () => {
      useAuthStore.setState({ session: googleUser({}) });
      await renderScreen();
      expect(screen.getByTestId('profile-name').props.children).toBe('priya@gmail.com');
      expect(screen.queryByTestId('profile-email')).toBeNull();
    });
  });

  describe('guest', () => {
    beforeEach(() => {
      useAuthStore.setState({ session: guestUser, status: 'ready' });
    });

    it('the Sign in card instead of the name; no Edit; every row and the bell stay', async () => {
      await renderScreen();
      heading(PROFILE_COPY.guestTitle, 2);
      expect(screen.getByText(PROFILE_COPY.guestBody)).toBeTruthy();
      expect(screen.queryByTestId('profile-identity')).toBeNull();
      expect(screen.queryByRole('button', { name: PROFILE_COPY.editLabel })).toBeNull();
      expect(screen.getAllByTestId(/^profile-row-(?!value)/)).toHaveLength(6);
      expect(screen.getByTestId('notification-bell')).toBeTruthy();
    });

    it('Sign in opens Sign in from Profile', async () => {
      await renderScreen();
      await fireEvent.press(screen.getByRole('button', { name: PROFILE_COPY.signIn }));
      expect(mockRouter.push).toHaveBeenCalledWith(signInFromProfileHref);
    });

    it('no session at all shows the same card', async () => {
      useAuthStore.setState({ session: null, status: 'ready' });
      await renderScreen();
      expect(screen.getByTestId('profile-guest-card')).toBeTruthy();
    });
  });

  it('while the session is restoring: a spinner, and the rows', async () => {
    useAuthStore.setState({ session: null, status: 'restoring' });
    await renderScreen();
    expect(screen.getByLabelText(PROFILE_COPY.loading)).toBeTruthy();
    expect(screen.queryByTestId('profile-guest-card')).toBeNull();
    expect(screen.queryByTestId('profile-identity')).toBeNull();
    expect(row('wallet')).toBeTruthy();
  });

  describe('rows', () => {
    it('wireframe order, roles and names', async () => {
      await renderScreen();
      const rows = screen.getAllByTestId(/^profile-row-(?!value)/);
      expect(rows.map((node) => [nameOf(node), roleOf(node)])).toEqual([
        ['My wallet, coming soon', 'button'],
        ['Purchase history, coming soon', 'button'],
        ['Rewards, coming soon', 'button'],
        ['Language, Hindi, English', 'link'],
        ['Feedback', 'link'],
        ['Share OnStar', 'button'],
      ]);
      for (const node of rows) expect(flat(node).minHeight).toBeGreaterThanOrEqual(44);
    });

    it.each([
      ['wallet', 'Wallet feature is coming soon'],
      ['purchases', 'Purchase history feature is coming soon'],
      ['rewards', 'Rewards feature is coming soon'],
    ])('%s shows "%s" (toast and live region) and stays on Profile', async (id, message) => {
      await renderScreen();
      await fireEvent.press(row(id));
      expect(live().props.children).toBe(message);
      expect(screen.getByTestId('toast', { includeHiddenElements: true }).props.children).toBe(message);
      expect(mockRouter.push).not.toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('Language shows the content languages and opens the Taste picker in edit mode', async () => {
      await renderScreen();
      expect(screen.getByTestId('profile-row-value-language', { includeHiddenElements: true }).props.children).toBe(
        'Hindi, English',
      );
      await fireEvent.press(row('language'));
      expect(mockRouter.push).toHaveBeenCalledWith(tastePickerEditHref);
    });

    it('Language reads "All languages" when none are saved', async () => {
      setLanguages([]);
      await renderScreen();
      expect(nameOf(row('language'))).toBe('Language, All languages');
    });

    it('Language has no value while the picks load', async () => {
      client.removeQueries();
      useAuthStore.setState({ session: null, status: 'ready' });
      await renderScreen();
      expect(nameOf(row('language'))).toBe('Language');
      expect(screen.queryByTestId('profile-row-value-language', { includeHiddenElements: true })).toBeNull();
    });

    it('Feedback opens the Feedback screen (6.4-N)', async () => {
      await renderScreen();
      await fireEvent.press(row('feedback'));
      expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.feedback);
    });

    it('Share OnStar shares a link to Home with a message', async () => {
      share.mockResolvedValue('shared');
      await renderScreen();
      await fireEvent.press(row('share'));
      expect(share).toHaveBeenCalledWith({
        title: 'OnStar',
        message: 'Watch short dramas on OnStar: onstar://home',
        url: 'onstar://home',
      });
      expect(live().props.children).toBe('');
    });

    it.each([
      ['copied', PROFILE_COPY.linkCopied],
      ['failed', PROFILE_COPY.shareFailed],
      ['cancelled', ''],
    ] as const)('Share OnStar %s → "%s"', async (result, message) => {
      share.mockResolvedValue(result);
      await renderScreen();
      await fireEvent.press(row('share'));
      await waitFor(() => expect(live().props.children).toBe(message));
    });
  });

  it('focus returns to the control that opened a screen (6.1-M)', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: PROFILE_COPY.settings }));
    expect(focus).not.toHaveBeenCalled();
    await screen.unmount();

    await renderScreen();
    await waitFor(() => expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus'));
    expect(focus).toHaveBeenCalledTimes(1);

    // Used once: switching back to the tab later doesn't move focus again.
    await screen.unmount();
    await renderScreen();
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 100)));
    expect(focus).toHaveBeenCalledTimes(1);
  });

  describe('layout', () => {
    it('phone: rows run the full width with 16 px inside', async () => {
      await renderScreen();
      expect(flat(row('wallet')).paddingHorizontal).toBe(16);
      expect(screen.queryByTestId('app-top-nav')).toBeNull();
      expect(screen.queryByTestId('genre-breadcrumb')).toBeNull();
    });

    it('desktop: Home › Profile, 32 px title, a 720 px column; the tabs layout draws the top bar', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderScreen();
      // The tab navigator already draws the top bar on wide screens; a second one here would stack (§6).
      expect(screen.queryByTestId('app-top-nav')).toBeNull();
      const crumb = screen.getByTestId('genre-breadcrumb');
      await fireEvent.press(within(crumb).getByRole('link', { name: 'Home' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
      expect(within(crumb).getByText(PROFILE_COPY.title)).toBeTruthy();
      expect(flat(heading(PROFILE_COPY.title, 1)).fontSize).toBe(
        PROFILE_LAYOUT.wideTitleFontSize,
      );
      expect(flat(row('wallet')).paddingHorizontal).toBe(12);
      expect(flat(screen.getByTestId('profile-inner')).maxWidth).toBe(720);
      // The bell stays in the Profile header (6.1-H).
      expect(within(screen.getByTestId('profile-header')).getByTestId('notification-bell')).toBeTruthy();
    });

    it('dark: black rows, dark hairlines, white text', async () => {
      jest.mocked(useColorScheme).mockReturnValue('dark');
      await renderScreen();
      expect(flat(row('wallet'))).toMatchObject({
        backgroundColor: Colors.dark.background,
        borderBottomColor: Colors.dark.backgroundSelected,
      });
      expect(flat(heading(PROFILE_COPY.title, 1)).color).toBe(Colors.dark.text);
    });
  });

  it('the Profile tab route draws this screen', async () => {
    await renderScreen(<ProfileRoute />);
    expect(screen.getByTestId('profile-identity')).toBeTruthy();
  });
});
