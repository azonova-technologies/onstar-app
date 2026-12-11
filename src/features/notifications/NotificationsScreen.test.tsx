import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { NOTIFICATIONS_COPY, NOTIFICATIONS_LAYOUT } from '@/constants/notifications';
import { playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { SERIES_COPY } from '@/constants/series';
import { Colors } from '@/constants/theme';
import { MOCK_SAVED_SERIES } from '@/data/mock-my-list';
import { sampleNotifications } from '@/data/mock-notifications';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useNotificationsStore } from '@/features/notifications/notifications-store';
import { NotificationsScreen } from '@/features/notifications/NotificationsScreen';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import type { LayoutMetrics } from '@/types/home';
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
// Desktop wraps the page in Profile's panel; here a stand-in with its × (the panel has its own tests).
jest.mock('@/components/ProfileSubpagePanel', () => {
  const { Pressable, View } = jest.requireActual('react-native');
  return {
    ProfileSubpagePanel: ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
      <View testID="subpage-panel">
        <Pressable role="button" aria-label="Close panel" onPress={onClose} />
        {children}
      </View>
    ),
  };
});
jest.mock('@/hooks/use-layout-metrics', () => ({ ...jest.requireActual('@/hooks/use-layout-metrics'), useLayoutMetrics: jest.fn() }));
// Desktop Profile opens over Home; Home itself has its own tests.
jest.mock('@/features/home/HomeScreen', () => ({ HomeScreen: () => null }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'dark') }));

const layout = jest.mocked(useLayoutMetrics);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };
const SAMPLE_IDS = Object.fromEntries(Object.keys(MOCK_SAVED_SERIES).map((id) => [id, true as const]));
const NEW_EPS = 'new-eps:bengaluru-roommates:12';
const COMPLETE = 'series-complete:ghar-wapsi';
const VIP = 'vip-renewal:sample';

let client = createQueryClient();
const wrap = (node: React.ReactNode) => <QueryClientProvider client={client}>{node}</QueryClientProvider>;

async function renderScreen() {
  await render(wrap(<NotificationsScreen />));
  await screen.findByTestId('notifications-list');
}

const rowIds = () =>
  screen.queryAllByTestId(/^notification-row-/).map((node) => String(node.props.testID).replace('notification-row-', ''));
const row = (id: string) => screen.getByTestId(`notification-row-${id}`);
const nameOf = (node: { props: Record<string, unknown> }) => (node.props['aria-label'] ?? node.props.accessibilityLabel) as string;
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const live = () => screen.getByTestId('toast-live-region');
const markAll = () => screen.getByTestId('notifications-mark-all');
const isDisabled = (node: { props: Record<string, unknown> }) =>
  node.props['aria-disabled'] === true || (node.props.accessibilityState as { disabled?: boolean } | undefined)?.disabled === true;

describe('Notifications (5.3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    useSavesStore.setState({ savedIds: { ...SAMPLE_IDS }, savedMeta: { ...MOCK_SAVED_SERIES } });
    useWatchProgressStore.setState({ records: {}, hidden: {} });
    useNotificationsStore.setState({ items: sampleNotifications(), retiredIds: [] });
    useAuthStore.setState({ session: null, status: 'ready' });
    jest.mocked(useColorScheme).mockReturnValue('dark');
  });

  afterEach(async () => {
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    client.clear();
  });

  describe('screen', () => {
    it('header: Back, "Notifications" (h1), Mark all read', async () => {
      await renderScreen();
      expect(screen.getByRole('heading', { name: NOTIFICATIONS_COPY.title })).toHaveProp('aria-level', 1);
      expect(screen.getByRole('button', { name: NOTIFICATIONS_COPY.back })).toBeTruthy();
      expect(screen.getByRole('button', { name: NOTIFICATIONS_COPY.markAllReadLabel })).toBeTruthy();
      expect(isDisabled(markAll())).toBe(false);
    });

    it('the wireframe rows, newest first, with full names; the dot only on the unread row', async () => {
      await renderScreen();
      expect(rowIds()).toEqual([NEW_EPS, COMPLETE, VIP]);
      expect(nameOf(row(NEW_EPS))).toBe('Unread. New episodes: Bengaluru Roommates episodes 11 to 12 are out. 2 hours ago.');
      expect(nameOf(row(COMPLETE))).toBe('Series complete: Ghar Wapsi in your list has all episodes. 3 days ago.');
      expect(nameOf(row(VIP))).toBe('VIP renews tomorrow: manage in your store account. 4 days ago.');
      expect(row(NEW_EPS)).toHaveProp('role', 'link');
      expect(screen.getByTestId(`notification-dot-${NEW_EPS}`, { includeHiddenElements: true })).toBeTruthy();
      expect(screen.queryByTestId(`notification-dot-${COMPLETE}`, { includeHiddenElements: true })).toBeNull();
      const text = within(row(NEW_EPS)).getByText('New episodes', { includeHiddenElements: true });
      expect(flat(text).fontWeight).toBe('700');
      expect(within(row(NEW_EPS)).getByText('2 h ago', { includeHiddenElements: true })).toBeTruthy();
    });

    it('New episodes → the Player at the first new episode; read; My List marks the series seen', async () => {
      await renderScreen();
      await fireEvent.press(row(NEW_EPS));
      expect(mockRouter.push).toHaveBeenCalledWith(playerHref('bengaluru-roommates', 11));
      expect(useNotificationsStore.getState().items[NEW_EPS].readAt).not.toBeNull();
      expect(useSavesStore.getState().savedMeta['bengaluru-roommates'].seenReleasedCount).toBe(12);
      await waitFor(() => expect(screen.queryByTestId(`notification-dot-${NEW_EPS}`, { includeHiddenElements: true })).toBeNull());
      expect(nameOf(row(NEW_EPS))).not.toMatch(/^Unread/);
      // Still listed after markSeen: it was stored when found (5.3-A).
      expect(rowIds()).toContain(NEW_EPS);
    });

    it('Series complete → the Series page', async () => {
      await renderScreen();
      await fireEvent.press(row(COMPLETE));
      expect(mockRouter.push).toHaveBeenCalledWith(seriesHref('ghar-wapsi'));
    });

    it('VIP → "Subscription feature is coming soon", no navigation', async () => {
      await renderScreen();
      await fireEvent.press(row(VIP));
      expect(mockRouter.push).not.toHaveBeenCalled();
      expect(screen.getByTestId('toast', { includeHiddenElements: true }).props.children).toBe(SERIES_COPY.subscriptionSoon);
      expect(live().props.children).toBe(SERIES_COPY.subscriptionSoon);
    });

    it('a row for a series no longer in the catalogue is skipped', async () => {
      useNotificationsStore.setState({
        items: {
          ...sampleNotifications(),
          gone: { id: 'gone', type: 'newEpisodes', seriesId: 'gone-series', fromEpisode: 2, toEpisode: 3, createdAt: new Date().toISOString(), readAt: null },
        },
      });
      await renderScreen();
      expect(rowIds()).toEqual([NEW_EPS, COMPLETE, VIP]);
    });

    it('a series that gets new episodes shows up on top, unread, "Just now"', async () => {
      useSavesStore.setState({
        savedMeta: { ...MOCK_SAVED_SERIES, 'monsoon-hearts': { savedAt: '2026-10-27T17:00:00.000Z', seenReleasedCount: 15 } },
      });
      await renderScreen();
      await waitFor(() => expect(rowIds()[0]).toBe('new-eps:monsoon-hearts:20'));
      expect(nameOf(row('new-eps:monsoon-hearts:20'))).toBe(
        'Unread. New episodes: Monsoon Hearts episodes 16 to 20 are out. Just now.',
      );
    });
  });

  describe('Mark all read (5.3-H)', () => {
    it('marks every row read, announces once, disables itself and focuses the heading', async () => {
      await renderScreen();
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      focus.mockClear();
      await fireEvent.press(markAll());
      expect(live().props.children).toBe(NOTIFICATIONS_COPY.allRead);
      expect(screen.queryAllByTestId(/^notification-dot-/, { includeHiddenElements: true })).toHaveLength(0);
      expect(isDisabled(markAll())).toBe(true);
      await waitFor(() => expect(focus).toHaveBeenCalled());
      const target = focus.mock.calls.at(-1)?.[0] as { props?: { children?: unknown } };
      expect(target?.props?.children).toBe(NOTIFICATIONS_COPY.title);
      focus.mockRestore();
    });

    it('disabled when nothing is unread; pressing it does nothing', async () => {
      useNotificationsStore.getState().markAllRead();
      await renderScreen();
      expect(isDisabled(markAll())).toBe(true);
      await fireEvent.press(markAll());
      expect(live().props.children).toBe('');
    });
  });

  describe('empty state (5.3-N)', () => {
    it('"No notifications yet" (h2) with Go to Home; Mark all read disabled; heading focused', async () => {
      useNotificationsStore.setState({ items: {} });
      useSavesStore.setState({ savedIds: {}, savedMeta: {} });
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await renderScreen();
      expect(screen.getByRole('heading', { name: NOTIFICATIONS_COPY.emptyTitle })).toHaveProp('aria-level', 2);
      expect(screen.getByText(NOTIFICATIONS_COPY.emptyBody)).toBeTruthy();
      expect(isDisabled(markAll())).toBe(true);
      await waitFor(() =>
        expect(focus.mock.calls.some((call) => (call[0] as { props?: { children?: unknown } })?.props?.children === NOTIFICATIONS_COPY.emptyTitle)).toBe(true),
      );
      focus.mockRestore();
      await fireEvent.press(screen.getByRole('button', { name: NOTIFICATIONS_COPY.goHome }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    });
  });

  describe('Back (5.3-M)', () => {
    it('goes back when there is history', async () => {
      await renderScreen();
      await fireEvent.press(screen.getByRole('button', { name: NOTIFICATIONS_COPY.back }));
      expect(mockRouter.back).toHaveBeenCalled();
    });

    it('opened by a deep link with nothing behind it → Profile', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      await renderScreen();
      await fireEvent.press(screen.getByRole('button', { name: NOTIFICATIONS_COPY.back }));
      expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile);
      expect(mockRouter.back).not.toHaveBeenCalled();
    });
  });

  describe('layout', () => {
    it('phone: full-width rows with 16 px inside, ≥ 44 px targets, light colours', async () => {
      await renderScreen();
      const style = flat(row(NEW_EPS));
      expect(style.paddingHorizontal).toBe(16);
      expect(style.minHeight).toBeGreaterThanOrEqual(44);
      expect(style.backgroundColor).toBe(Colors.dark.background);
      expect(style.borderBottomColor).toBe(Colors.dark.backgroundSelected);
      expect(flat(markAll()).minHeight).toBeGreaterThanOrEqual(NOTIFICATIONS_LAYOUT.minTouchTarget);
      expect(screen.queryByTestId('app-top-nav')).toBeNull();
    });

    it('dark: theme colours', async () => {
      jest.mocked(useColorScheme).mockReturnValue('dark');
      await renderScreen();
      expect(flat(row(NEW_EPS)).backgroundColor).toBe(Colors.dark.background);
      const time = within(row(NEW_EPS)).getByText('2 h ago', { includeHiddenElements: true });
      expect(flat(time).color).toBe(Colors.dark.textSecondary);
      expect(flat(screen.getByTestId(`notification-dot-${NEW_EPS}`, { includeHiddenElements: true })).backgroundColor).toBe(Colors.dark.text);
    });

    it('desktop: in Profile\'s panel with ‹ Profile, 32 px title, 720 px list, 12 px inside rows', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderScreen();
      expect(screen.getByTestId('subpage-panel')).toBeTruthy();
      expect(flat(screen.getByRole('heading', { name: NOTIFICATIONS_COPY.title })).fontSize).toBe(32);
      expect(flat(row(NEW_EPS)).paddingHorizontal).toBe(12);
      expect(flat(screen.getByTestId('notifications-header')).maxWidth).toBe(720);
      expect(flat(screen.getByTestId(`notification-cell-${NEW_EPS}`)).maxWidth).toBe(720);
      await fireEvent.press(screen.getByRole('button', { name: 'Back to Profile' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.profile);
    });

    it('times refresh every minute (fake timers)', async () => {
      useNotificationsStore.setState({
        items: { a: { id: 'a', type: 'vipRenewal', createdAt: new Date().toISOString(), readAt: null } },
      });
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
      try {
        await renderScreen();
        expect(within(row('a')).getByText('Just now', { includeHiddenElements: true })).toBeTruthy();
        await act(async () => jest.advanceTimersByTime(2 * 60_000 + 10));
        expect(within(row('a')).getByText(/min ago$/, { includeHiddenElements: true })).toBeTruthy();
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('bell (5.3-K, L)', () => {
    it('dot and count in its name; opens Notifications', async () => {
      await render(wrap(<NotificationBell />));
      const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
      expect(screen.getByTestId('notification-bell-badge', { includeHiddenElements: true })).toBeTruthy();
      expect(flat(bell).width).toBe(44);
      expect(flat(bell).height).toBe(44);
      await fireEvent.press(bell);
      expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.notifications);
    });

    it('nothing unread: no dot, plain name; it follows Mark all read', async () => {
      await render(wrap(<NotificationBell />));
      await screen.findByRole('button', { name: 'Notifications, 1 unread' });
      await act(async () => useNotificationsStore.getState().markAllRead());
      expect(screen.getByRole('button', { name: NOTIFICATIONS_COPY.bellLabel })).toBeTruthy();
      expect(screen.queryByTestId('notification-bell-badge', { includeHiddenElements: true })).toBeNull();
    });

    it('counts rows found from My List too', async () => {
      useSavesStore.setState({
        savedMeta: { ...MOCK_SAVED_SERIES, 'monsoon-hearts': { savedAt: '2026-10-27T17:00:00.000Z', seenReleasedCount: 15 } },
      });
      await render(wrap(<NotificationBell />));
      expect(await screen.findByRole('button', { name: 'Notifications, 2 unread' })).toBeTruthy();
    });

    it('the Profile placeholder carries the bell until 6.1', async () => {
      await render(wrap(<ProfileRoute />));
      expect(await screen.findByTestId('notification-bell')).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Profile' })).toBeTruthy();
    });
  });
});
