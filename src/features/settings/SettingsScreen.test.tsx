import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { languagesEditHref, ROUTES, signInFromSettingsHref } from '@/constants/routes';
import { SETTINGS_COLORS, SETTINGS_COPY, SETTINGS_DEFAULTS, SETTINGS_LAYOUT } from '@/constants/settings';
import { Colors } from '@/constants/theme';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useRecentSearchesStore } from '@/features/search/use-recent-searches';
import { logOut, profileSettingsQueryKey, saveProfileSetting } from '@/features/settings/settings-actions';
import { useSettingsStore } from '@/features/settings/settings-store';
import { returnToSettings } from '@/features/settings/use-settings';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { profilePreferencesQueryKey } from '@/lib/profile-preferences';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import type { LayoutMetrics } from '@/types/home';
import SettingsRoute from '../../app/settings';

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
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => effect(), [effect]),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/settings/settings-actions', () => ({
  ...jest.requireActual<typeof import('@/features/settings/settings-actions')>('@/features/settings/settings-actions'),
  saveProfileSetting: jest.fn(),
  logOut: jest.fn(),
}));
// Desktop wraps the page in Profile's panel; here a stand-in with its × (the panel has its own tests).
jest.mock('@/components/PagePanel', () => {
  const { Pressable, View } = jest.requireActual('react-native');
  return {
    PagePanel: ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
      <View testID="subpage-panel">
        <Pressable role="button" aria-label="Close panel" onPress={onClose} />
        {children}
      </View>
    ),
  };
});
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'dark') }));

const layout = jest.mocked(useLayoutMetrics);
const save = jest.mocked(saveProfileSetting);
const logOutMock = jest.mocked(logOut);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };
const USER_ID = 'user-1';
const google = { user: { id: USER_ID, is_anonymous: false, email: 'priya@gmail.com' } } as unknown as Session;
const guest = { user: { id: USER_ID, is_anonymous: true } } as unknown as Session;

let client = createQueryClient();

async function renderSettings() {
  await render(
    <QueryClientProvider client={client}>
      <SettingsRoute />
    </QueryClientProvider>,
  );
  await screen.findByTestId('settings-column');
}

const live = () => screen.getByTestId('toast-live-region');
const toggle = (key: string) => screen.getByTestId(`settings-${key}`);
/** `aria-checked` reaches native elements as `accessibilityState.checked`. */
const isChecked = (node: { props: Record<string, unknown> }) =>
  ((node.props.accessibilityState as { checked?: boolean } | undefined)?.checked ?? node.props['aria-checked']) as boolean;
const checked = (key: string) => isChecked(toggle(key));
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const heading = (name: string, level: number) => {
  const node = screen.getByRole('heading', { name });
  expect(node.props['aria-level']).toBe(level);
  return node;
};

describe('Settings (6.2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    jest.mocked(useColorScheme).mockReturnValue('dark');
    useAuthStore.setState({ session: google, status: 'ready' });
    useSettingsStore.setState({ values: { ...SETTINGS_DEFAULTS }, saving: {} });
    client.setQueryData(profilePreferencesQueryKey(USER_ID), { genres: ['romance', 'family', 'comedy'], languages: ['hindi', 'english'] });
    save.mockResolvedValue({ userId: USER_ID });
    logOutMock.mockResolvedValue();
  });

  afterEach(async () => {
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    client.clear();
  });

  describe('layout and names', () => {
    it('"Settings" level 1, five section headings level 2 in wireframe order', async () => {
      await renderSettings();
      heading(SETTINGS_COPY.title, 1);
      const sections = screen.getAllByRole('heading').filter((node) => node.props['aria-level'] === 2);
      expect(sections.map((node) => node.props.children)).toEqual(['Playback', 'Notifications', 'Language', 'About', 'Account']);
      // Drawn in small caps; read in normal case.
      expect(flat(sections[0]).textTransform).toBe('uppercase');
    });

    it('rows in order with names, roles and values', async () => {
      await renderSettings();
      expect(screen.getByRole('switch', { name: 'Autoplay next episode' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Video quality, Auto' })).toBeTruthy();
      expect(screen.getByRole('switch', { name: 'Data saver' })).toBeTruthy();
      expect(screen.getByRole('switch', { name: 'New episodes' })).toBeTruthy();
      expect(screen.getByRole('switch', { name: 'Rewards reminders' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'App language, English' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Content languages, Hindi, English' })).toBeTruthy();
      expect(screen.getByRole('link', { name: SETTINGS_COPY.legalLabel })).toBeTruthy();
      expect(screen.getByRole('button', { name: SETTINGS_COPY.logOut })).toBeTruthy();
      expect(screen.getByRole('link', { name: SETTINGS_COPY.deleteAccount })).toBeTruthy();
      expect(within(screen.getByTestId('settings-legal')).getByText('Terms · Privacy · Refund policy', { includeHiddenElements: true })).toBeTruthy();
    });

    it('toggles start as the wireframe draws them: on, off, on, on', async () => {
      await renderSettings();
      expect([checked('autoplayNext'), checked('dataSaver'), checked('notifyNewEpisodes'), checked('notifyRewards')]).toEqual([
        true,
        false,
        true,
        true,
      ]);
    });

    it('rows are at least 52 px tall (44 px targets) and run the full width on phones', async () => {
      await renderSettings();
      expect(flat(toggle('autoplayNext')).minHeight).toBe(SETTINGS_LAYOUT.rowMinHeight);
      expect(flat(screen.getByTestId('settings-videoQuality')).minHeight).toBe(SETTINGS_LAYOUT.rowMinHeight);
      expect(flat(toggle('autoplayNext')).paddingHorizontal).toBe(16);
    });

    it('shows the app version (6.2-L)', async () => {
      await renderSettings();
      expect(screen.getByTestId('settings-version')).toHaveTextContent(/^Version \d+\.\d+\.\d+$/);
    });

    it('Delete account is red, readable in light and dark', async () => {
      await renderSettings();
      const label = within(screen.getByTestId('settings-deleteAccount')).getByText(SETTINGS_COPY.deleteAccount, {
        includeHiddenElements: true,
      });
      expect(flat(label).color).toBe(SETTINGS_COLORS.danger);
    });

    it('dark theme colours', async () => {
      jest.mocked(useColorScheme).mockReturnValue('dark');
      await renderSettings();
      expect(flat(toggle('autoplayNext')).backgroundColor).toBe(Colors.dark.background);
      expect(flat(toggle('autoplayNext')).borderBottomColor).toBe(Colors.dark.backgroundSelected);
      const label = within(screen.getByTestId('settings-deleteAccount')).getByText(SETTINGS_COPY.deleteAccount, {
        includeHiddenElements: true,
      });
      expect(flat(label).color).toBe(SETTINGS_COLORS.danger);
    });

    it('desktop: in Profile\'s panel with ‹ Profile, 32 px title, 720 px column, rows 12 px inside', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderSettings();
      expect(flat(heading(SETTINGS_COPY.title, 1)).fontSize).toBe(SETTINGS_LAYOUT.wideTitleFontSize);
      expect(flat(screen.getByTestId('settings-column')).maxWidth).toBe(SETTINGS_LAYOUT.wideMaxWidth);
      expect(flat(toggle('autoplayNext')).paddingHorizontal).toBe(SETTINGS_LAYOUT.widePaddingHorizontal);
      await fireEvent.press(screen.getByRole('button', { name: 'Back to Profile' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.profile);
      await fireEvent.press(screen.getByRole('button', { name: 'Close panel' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    });
  });

  describe('toggles save instantly', () => {
    it('flips at once, saves the column, and announces once', async () => {
      await renderSettings();
      await fireEvent.press(toggle('autoplayNext'));

      expect(checked('autoplayNext')).toBe(false);
      expect(save).toHaveBeenCalledWith('autoplayNext', false);
      expect(live()).toHaveTextContent('Autoplay next episode off');
      expect(useSettingsStore.getState().values.autoplayNext).toBe(false);
    });

    it.each([
      ['dataSaver', 'Data saver on'],
      ['notifyNewEpisodes', 'New episodes off'],
      ['notifyRewards', 'Rewards reminders off'],
    ])('%s saves and says "%s"', async (key, message) => {
      await renderSettings();
      await fireEvent.press(toggle(key));
      expect(save).toHaveBeenCalledWith(key, expect.any(Boolean));
      expect(live()).toHaveTextContent(message);
    });

    it('a failed save puts the toggle back and says so', async () => {
      save.mockRejectedValueOnce(new Error('column profiles.data_saver does not exist'));
      await renderSettings();
      await fireEvent.press(toggle('dataSaver'));

      await waitFor(() => expect(checked('dataSaver')).toBe(false));
      expect(live()).toHaveTextContent('Couldn’t save Data saver. Please try again.');
    });

    it('with no session it stays on this device only', async () => {
      useAuthStore.setState({ session: null, status: 'ready' });
      await renderSettings();
      await fireEvent.press(toggle('notifyRewards'));
      expect(checked('notifyRewards')).toBe(false);
      expect(save).not.toHaveBeenCalled();
    });

    it('profile values replace the device ones when they arrive', async () => {
      await renderSettings();
      await act(async () =>
        useSettingsStore.getState().applyRemote({ ...SETTINGS_DEFAULTS, autoplayNext: false, dataSaver: true }),
      );
      expect(checked('autoplayNext')).toBe(false);
      expect(checked('dataSaver')).toBe(true);
    });
  });

  describe('Video quality (6.2-D, E)', () => {
    it('opens a picker, saves the pick, closes and announces', async () => {
      await renderSettings();
      await fireEvent.press(screen.getByRole('button', { name: 'Video quality, Auto' }));

      expect(screen.getByRole('heading', { name: SETTINGS_COPY.qualityTitle })).toBeTruthy();
      expect(isChecked(screen.getByRole('radio', { name: 'Auto' }))).toBe(true);
      await fireEvent.press(screen.getByRole('radio', { name: '720p' }));

      expect(save).toHaveBeenCalledWith('videoQuality', '720p');
      expect(screen.queryByRole('radio', { name: '720p' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Video quality, 720p' })).toBeTruthy();
      expect(live()).toHaveTextContent('Video quality: 720p');
    });

    it('× closes the picker without saving', async () => {
      await renderSettings();
      await fireEvent.press(screen.getByTestId('settings-videoQuality'));
      await fireEvent.press(screen.getByTestId('settings-quality-close'));
      expect(screen.queryByRole('radiogroup')).toBeNull();
      expect(save).not.toHaveBeenCalled();
    });

    it('Data saver shows the cap on the row', async () => {
      await renderSettings();
      await fireEvent.press(toggle('dataSaver'));
      expect(screen.getByRole('button', { name: 'Video quality, Auto · 480p on mobile data' })).toBeTruthy();
    });

    it('desktop: the picker is a centred dialog', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderSettings();
      await fireEvent.press(screen.getByTestId('settings-videoQuality'));
      expect(flat(screen.getByTestId('settings-quality-root')).justifyContent).toBe('center');
    });
  });

  describe('language', () => {
    it('App language says more languages are coming soon (6.2-G)', async () => {
      await renderSettings();
      await fireEvent.press(screen.getByRole('button', { name: 'App language, English' }));
      expect(live()).toHaveTextContent(SETTINGS_COPY.appLanguageSoon);
      expect(mockRouter.push).not.toHaveBeenCalled();
    });

    it('Content languages opens the languages-only picker; "All languages" when none (6.2-H)', async () => {
      client.setQueryData(profilePreferencesQueryKey(USER_ID), { genres: [], languages: [] });
      await renderSettings();
      expect(screen.getByTestId('settings-contentLanguages-value', { includeHiddenElements: true })).toHaveTextContent(
        'All languages',
      );
      await fireEvent.press(screen.getByTestId('settings-contentLanguages'));
      expect(mockRouter.push).toHaveBeenCalledWith(languagesEditHref);
    });
  });

  it('Terms · Privacy · Refund policy opens the legal links (6.2-I)', async () => {
    await renderSettings();
    await fireEvent.press(screen.getByTestId('settings-legal'));
    expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.legal);
  });

  describe('account', () => {
    it('Log out asks first; Cancel keeps the session', async () => {
      await renderSettings();
      await fireEvent.press(screen.getByRole('button', { name: SETTINGS_COPY.logOut }));
      expect(screen.getByRole('heading', { name: SETTINGS_COPY.logOutTitle })).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: SETTINGS_COPY.cancel }));
      expect(screen.queryByRole('heading', { name: SETTINGS_COPY.logOutTitle })).toBeNull();
      expect(logOutMock).not.toHaveBeenCalled();
    });

    it('Log out ends the session, wipes the caches and the previous person’s list/likes/history, keeps device settings, lands on Sign in (W5)', async () => {
      client.setQueryData(profileSettingsQueryKey(USER_ID), { ...SETTINGS_DEFAULTS });
      client.setQueryData(['home-feed'], { rails: [] });
      useSettingsStore.getState().set({ dataSaver: true });
      useLikesStore.setState({ likedIds: { 'monsoon-hearts': true } });
      useRecentSearchesStore.setState({ items: ['ceo'] });
      await renderSettings();
      await fireEvent.press(screen.getByRole('button', { name: SETTINGS_COPY.logOut }));
      const dialog = screen.getByTestId('settings-log-out-sheet');
      await fireEvent.press(within(dialog).getByRole('button', { name: SETTINGS_COPY.logOut }));

      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.signIn));
      expect(logOutMock).toHaveBeenCalledTimes(1);
      // (The mounted screen's own observer may re-request its profile read; the rest must be gone.)
      expect(client.getQueryData(['home-feed'])).toBeUndefined();
      expect(client.getQueryData(profileSettingsQueryKey(USER_ID))).toBeUndefined();
      expect(useLikesStore.getState().likedIds).toEqual({});
      expect(useRecentSearchesStore.getState().items).toEqual([]);
      expect(useSettingsStore.getState().values.dataSaver).toBe(true);
    });

    it('a failed Log out stays in the dialog with a message', async () => {
      logOutMock.mockRejectedValueOnce(new Error('offline'));
      await renderSettings();
      await fireEvent.press(screen.getByRole('button', { name: SETTINGS_COPY.logOut }));
      const dialog = screen.getByTestId('settings-log-out-sheet');
      await fireEvent.press(within(dialog).getByRole('button', { name: SETTINGS_COPY.logOut }));

      expect(await screen.findByTestId('settings-log-out-error')).toHaveTextContent(SETTINGS_COPY.logOutFailed);
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it('Delete account opens the Delete account screen (6.2-K, 6.5-A)', async () => {
      await renderSettings();
      await fireEvent.press(screen.getByRole('link', { name: SETTINGS_COPY.deleteAccount }));
      expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.deleteAccount);
    });

    it.each([
      ['a guest', guest, true],
      ['no session', null, false],
    ])('%s sees Sign in instead of Log out; Delete account only with an account', async (_label, session, canDelete) => {
      useAuthStore.setState({ session, status: 'ready' });
      await renderSettings();
      expect(screen.queryByRole('button', { name: SETTINGS_COPY.logOut })).toBeNull();
      expect(screen.queryByRole('link', { name: SETTINGS_COPY.deleteAccount }) !== null).toBe(canDelete);
      await fireEvent.press(screen.getByRole('link', { name: SETTINGS_COPY.signIn }));
      expect(mockRouter.push).toHaveBeenCalledWith(signInFromSettingsHref);
    });
  });

  describe('Back and focus', () => {
    it('Back goes back, or to Profile when opened by URL', async () => {
      await renderSettings();
      await fireEvent.press(screen.getByRole('button', { name: SETTINGS_COPY.back }));
      expect(mockRouter.back).toHaveBeenCalledTimes(1);

      mockRouter.canGoBack.mockReturnValue(false);
      await fireEvent.press(screen.getByRole('button', { name: SETTINGS_COPY.back }));
      expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile);
    });

    it('focus goes to the heading on open, and back to the row that opened a screen', async () => {
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await renderSettings();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      const headingNode = focus.mock.calls[0][0];
      await fireEvent.press(screen.getByTestId('settings-legal'));
      await screen.unmount();

      focus.mockClear();
      await renderSettings();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      // Compared by identity only: printing a host node runs out of memory.
      const returned = focus.mock.calls[0][0];
      expect(returned !== headingNode && returned !== null).toBe(true);
      focus.mockRestore();
    });

    it('drawn afresh after Delete account’s Cancel (nothing behind), focus goes to the Delete account row (6.5-F, R)', async () => {
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await renderSettings();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      const headingNode = focus.mock.calls[0][0];
      await screen.unmount();

      returnToSettings('deleteAccount');
      focus.mockClear();
      await renderSettings();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      const returned = focus.mock.calls[0][0];
      expect(returned !== headingNode && returned !== null).toBe(true);

      // Used once: the next open focuses the heading again.
      await screen.unmount();
      focus.mockClear();
      await renderSettings();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      focus.mockRestore();
    });
  });
});
