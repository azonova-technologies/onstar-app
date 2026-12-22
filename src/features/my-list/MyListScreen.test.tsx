import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, BackHandler, StyleSheet } from 'react-native';

import { MY_LIST_COPY, MY_LIST_LAYOUT } from '@/constants/my-list';
import { playerHref, resumeHref, ROUTES, seriesHref } from '@/constants/routes';
import { Colors } from '@/constants/theme';
import { MOCK_SAVED_SERIES } from '@/data/mock-my-list';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { fetchHomeFeed } from '@/features/home/home-feed';
import { MyListScreen } from '@/features/my-list/MyListScreen';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import type { LayoutMetrics } from '@/types/home';

const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const mockRouter = { push: jest.fn(), navigate: jest.fn(), setParams: jest.fn() };
/** Each focus-effect clean-up, so a test can "leave the tab". */
const mockBlurs: (() => void)[] = [];

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => ({}),
    useFocusEffect: (effect: () => void | (() => void)) =>
      useEffect(() => {
        const cleanup = effect();
        if (cleanup) mockBlurs.push(cleanup);
        return cleanup;
      }, [effect]),
  };
});
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'dark') }));
jest.mock('@/features/home/home-feed', () => ({
  ...jest.requireActual('@/features/home/home-feed'),
  fetchHomeFeed: jest.fn(),
}));
jest.mock('@/constants/my-list', () => {
  const actual = jest.requireActual('@/constants/my-list');
  // A plain object the tests change (not a getter: see 3.5 §6).
  return { ...actual, MY_LIST_TIMING: { undoMs: 60_000 } };
});

const layout = jest.mocked(useLayoutMetrics);
const fetchFeed = jest.mocked(fetchHomeFeed);
const realFetch = jest.requireActual<typeof import('@/features/home/home-feed')>('@/features/home/home-feed').fetchHomeFeed;
const timing = jest.requireMock<{ MY_LIST_TIMING: { undoMs: number } }>('@/constants/my-list').MY_LIST_TIMING;

const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };
const SAMPLE_IDS = Object.fromEntries(Object.keys(MOCK_SAVED_SERIES).map((id) => [id, true as const]));

let client = createQueryClient();

async function renderMyList() {
  await render(
    <QueryClientProvider client={client}>
      <MyListScreen />
    </QueryClientProvider>,
  );
  await screen.findByTestId('my-list-grid');
}

const card = (id: string) => screen.getByTestId(`my-list-card-${id}`);
const nameOf = (node: { props: Record<string, unknown> }) => (node.props['aria-label'] ?? node.props.accessibilityLabel) as string;
const cardIds = () =>
  screen
    .queryAllByTestId(/^my-list-card-(?!progress)/)
    .map((node) => String(node.props.testID).replace('my-list-card-', ''));
const live = () => screen.getByTestId('toast-live-region');
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

describe('MyListScreen (5.1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBlurs.length = 0;
    timing.undoMs = 60_000;
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    fetchFeed.mockImplementation(realFetch);
    useSavesStore.setState({ savedIds: { ...SAMPLE_IDS }, savedMeta: { ...MOCK_SAVED_SERIES } });
    useWatchProgressStore.setState({ records: {} });
    useAuthStore.setState({ session: null, status: 'ready' });
    jest.mocked(useColorScheme).mockReturnValue('dark');
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  describe('grid', () => {
    it('header, Saved selected, then the sample list newest first with every status', async () => {
      await renderMyList();
      expect(screen.getByRole('heading', { name: MY_LIST_COPY.title })).toHaveProp('aria-level', 1);
      expect(screen.getByRole('button', { name: MY_LIST_COPY.editLabel })).toBeTruthy();
      expect(screen.getByTestId('my-list-tab-saved')).toBeSelected();
      expect(screen.getByTestId('my-list-tab-liked')).not.toBeSelected();
      expect(screen.getByTestId('my-list-tab-history')).not.toBeSelected();

      expect(cardIds()).toEqual(['ceo-secret-bride', 'monsoon-hearts', 'badla-second-wife', 'reborn-queen', 'bengaluru-roommates', 'ghar-wapsi']);
      expect(screen.getAllByRole('link').map(nameOf)).toEqual([
        'The CEO’s Secret Bride, episode 12 of 60. Resume.',
        'Monsoon Hearts, not started',
        expect.stringMatching(/, episode 24 of 70\. Resume\.$/),
        expect.stringMatching(/, episode 3 of 90\. Resume\.$/),
        expect.stringMatching(/^Bengaluru Roommates, new episodes$/),
        'Ghar Wapsi, finished',
      ]);
      for (const line of ['EP 12 / 60', 'Not started', 'EP 24 / 70', 'EP 3 / 90', 'New EPs', 'Finished']) {
        expect(screen.getByText(line, { includeHiddenElements: true })).toBeTruthy();
      }
    });

    it('bars: furthest / total, empty when not started, full when finished', async () => {
      await renderMyList();
      const bar = (id: string) => flat(within(card(id)).getByTestId('my-list-card-progress', { includeHiddenElements: true })).width;
      expect(bar('ceo-secret-bride')).toBe('20%');
      expect(bar('monsoon-hearts')).toBe('0%');
      expect(bar('bengaluru-roommates')).toBe('25%');
      expect(bar('ghar-wapsi')).toBe('100%');
    });

    it('3 columns on phones', async () => {
      await renderMyList();
      // 3 columns: (375 − 32 − 2 × 10) / 3 → 107 px posters.
      expect(flat(card('ceo-secret-bride')).width).toBe(107);
    });

    it('desktop: the same grid, card and title sizes as Categories, the same Edit', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderMyList();
      // Same as Home rails: 5 columns of (960 − 64 − 4 × 10) / 5 → 171 px posters.
      expect(flat(card('ceo-secret-bride')).width).toBe(171);
      expect(flat(screen.getByRole('heading', { name: MY_LIST_COPY.title })).fontSize).toBe(MY_LIST_LAYOUT.titleFontSize);
      // Edit works the same on desktop.
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      expect(screen.getByTestId('my-list-edit-bar')).toBeTruthy();
    });

    it('light theme: title and status chip colour', async () => {
      await renderMyList();
      // Not started / New EPs / Finished are chips on the poster; EP n / N is the grey line under the title.
      expect(flat(screen.getByText('Not started', { includeHiddenElements: true })).color).toBe(Colors.dark.text);
      expect(flat(screen.getByText('EP 12 / 60', { includeHiddenElements: true })).color).toBe(Colors.dark.textSecondary);
      expect(flat(screen.getByText('Monsoon Hearts', { includeHiddenElements: true })).color).toBe(Colors.dark.text);
    });

    it('dark theme', async () => {
      jest.mocked(useColorScheme).mockReturnValue('dark');
      await renderMyList();
      // Not started / New EPs / Finished are chips on the poster; EP n / N is the grey line under the title.
      expect(flat(screen.getByText('Not started', { includeHiddenElements: true })).color).toBe(Colors.dark.text);
      expect(flat(screen.getByText('EP 12 / 60', { includeHiddenElements: true })).color).toBe(Colors.dark.textSecondary);
      expect(flat(screen.getByText('Monsoon Hearts', { includeHiddenElements: true })).color).toBe(Colors.dark.text);
    });

    it('guest (no session): the same device list, no sign-in wall (5.1-K)', async () => {
      useAuthStore.setState({ session: null, status: 'ready' });
      await renderMyList();
      expect(cardIds()).toHaveLength(6);
      expect(screen.queryByText(/sign in/i)).toBeNull();
    });
  });

  describe('tap → resume (5.1-G)', () => {
    it('in progress → the Continue-watching resume link', async () => {
      await renderMyList();
      await fireEvent.press(card('ceo-secret-bride'));
      expect(mockRouter.push).toHaveBeenCalledWith(resumeHref('ceo-secret-bride'));
    });

    it('not started → EP 1', async () => {
      await renderMyList();
      await fireEvent.press(card('monsoon-hearts'));
      expect(mockRouter.push).toHaveBeenCalledWith(playerHref('monsoon-hearts', 1));
    });

    it('finished → the Series page', async () => {
      await renderMyList();
      await fireEvent.press(card('ghar-wapsi'));
      expect(mockRouter.push).toHaveBeenCalledWith(seriesHref('ghar-wapsi'));
    });

    it('New EPs → the first new episode (locked: the Player shows its Unlock sheet), then no longer new', async () => {
      await renderMyList();
      await fireEvent.press(card('bengaluru-roommates'));
      expect(mockRouter.push).toHaveBeenCalledWith(playerHref('bengaluru-roommates', 11));
      expect(useSavesStore.getState().savedMeta['bengaluru-roommates']?.seenReleasedCount).toBe(12);
      expect(within(card('bengaluru-roommates')).getByText('EP 10 / 40', { includeHiddenElements: true })).toBeTruthy();
    });

    it('progress saved on this device replaces the sample (refreshed on focus)', async () => {
      useWatchProgressStore.setState({
        records: {
          'monsoon-hearts': { episodeNumber: 3, positionSeconds: 30, durationSeconds: 118, updatedAt: '2026-10-28T10:00:00.000Z', furthestEpisodeNumber: 3 },
        },
      });
      await renderMyList();
      expect(within(card('monsoon-hearts')).getByText('EP 3 / 50', { includeHiddenElements: true })).toBeTruthy();
      await fireEvent.press(card('monsoon-hearts'));
      expect(mockRouter.push).toHaveBeenCalledWith(resumeHref('monsoon-hearts'));
    });
  });

  describe('Edit (5.1-H)', () => {
    it('Edit → checkboxes; select two → Remove 2 series → gone, announced, focus to the first card left', async () => {
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      expect(screen.getByRole('button', { name: MY_LIST_COPY.doneLabel })).toBeTruthy();
      expect(screen.getByText(MY_LIST_COPY.done)).toBeTruthy();
      expect(screen.queryAllByRole('link')).toHaveLength(0);
      const boxes = screen.getAllByRole('checkbox');
      expect(boxes).toHaveLength(6);
      expect(nameOf(boxes[0])).toBe('The CEO’s Secret Bride, episode 12 of 60');
      expect(boxes[0]).not.toBeChecked();

      const remove = screen.getByTestId('my-list-remove');
      expect(remove).toBeDisabled();

      await fireEvent.press(card('ceo-secret-bride'));
      await fireEvent.press(card('monsoon-hearts'));
      expect(card('ceo-secret-bride')).toBeChecked();
      expect(within(card('ceo-secret-bride')).getByTestId('my-list-check-on', { includeHiddenElements: true })).toBeTruthy();
      expect(nameOf(screen.getByTestId('my-list-remove'))).toBe('Remove 2 series');
      expect(screen.getByText('Remove (2)', { includeHiddenElements: true })).toBeTruthy();
      // Tapping in Edit mode never opens anything.
      expect(mockRouter.push).not.toHaveBeenCalled();

      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await fireEvent.press(screen.getByTestId('my-list-remove'));
      expect(cardIds()).toEqual(['badla-second-wife', 'reborn-queen', 'bengaluru-roommates', 'ghar-wapsi']);
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      // Compare by test id: a failed match on a host instance prints a diff too big for Jest.
      expect(String((focus.mock.calls[0]?.[0] as { props?: { testID?: string } })?.props?.testID)).toBe('my-list-card-badla-second-wife');
      focus.mockRestore();
      expect(useSavesStore.getState().savedIds['ceo-secret-bride']).toBeUndefined();
      expect(live()).toHaveTextContent('2 series removed');
      expect(screen.getByRole('button', { name: 'Undo, put 2 series back' })).toBeTruthy();
      // Still editing, nothing selected.
      expect(screen.getByTestId('my-list-remove')).toBeDisabled();
    });

    it('Undo puts them back in their old places; removing keeps watch progress', async () => {
      const record = { episodeNumber: 2, positionSeconds: 5, durationSeconds: 118, updatedAt: '2026-10-28T10:00:00.000Z', furthestEpisodeNumber: 2 };
      useWatchProgressStore.setState({ records: { 'monsoon-hearts': record } });
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      await fireEvent.press(card('monsoon-hearts'));
      await fireEvent.press(screen.getByTestId('my-list-remove'));
      // The series is gone from the list, but its progress is exactly as it was.
      expect(cardIds()).not.toContain('monsoon-hearts');
      expect(useWatchProgressStore.getState().records).toEqual({ 'monsoon-hearts': record });

      await fireEvent.press(screen.getByTestId('my-list-undo'));
      expect(useWatchProgressStore.getState().records).toEqual({ 'monsoon-hearts': record });
      expect(cardIds()[1]).toBe('monsoon-hearts');
      expect(useSavesStore.getState().savedMeta['monsoon-hearts']).toEqual(MOCK_SAVED_SERIES['monsoon-hearts']);
      expect(live()).toHaveTextContent('1 series put back');
      expect(screen.queryByTestId('my-list-undo-toast')).toBeNull();
    });

    it('Undo goes after its time, but not while it has focus', async () => {
      timing.undoMs = 5000;
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      await fireEvent.press(card('reborn-queen'));
      // Fake timers from here, so the 5 s don't depend on how fast the machine is.
      jest.useFakeTimers();
      try {
        await fireEvent.press(screen.getByTestId('my-list-remove'));
        await act(async () => jest.advanceTimersByTime(4000));
        expect(screen.getByTestId('my-list-undo-toast')).toBeTruthy();
        await fireEvent(screen.getByTestId('my-list-undo'), 'focus');
        await act(async () => jest.advanceTimersByTime(20_000));
        expect(screen.getByTestId('my-list-undo-toast')).toBeTruthy();
        await fireEvent(screen.getByTestId('my-list-undo'), 'blur');
        await act(async () => jest.advanceTimersByTime(4900));
        expect(screen.getByTestId('my-list-undo-toast')).toBeTruthy();
        await act(async () => jest.advanceTimersByTime(200));
        expect(screen.queryByTestId('my-list-undo-toast')).toBeNull();
        expect(useSavesStore.getState().savedIds['reborn-queen']).toBeUndefined();
      } finally {
        jest.useRealTimers();
      }
    });

    it('Select all ↔ Deselect all', async () => {
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      await fireEvent.press(screen.getByText(MY_LIST_COPY.selectAll));
      for (const box of screen.getAllByRole('checkbox')) expect(box).toBeChecked();
      expect(nameOf(screen.getByTestId('my-list-remove'))).toBe('Remove 6 series');
      await fireEvent.press(screen.getByText(MY_LIST_COPY.deselectAll));
      for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked();
    });

    it('Done (cancel) leaves Edit with nothing removed', async () => {
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      await fireEvent.press(card('reborn-queen'));
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      expect(screen.queryByTestId('my-list-edit-bar')).toBeNull();
      expect(cardIds()).toHaveLength(6);
      // Selection doesn't come back next time.
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      expect(card('reborn-queen')).not.toBeChecked();
    });

    it('Android Back leaves Edit mode instead of the screen', async () => {
      const add = jest.spyOn(BackHandler, 'addEventListener');
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      // The last `hardwareBackPress` listener is the one Edit mode registered.
      expect(add).toHaveBeenLastCalledWith('hardwareBackPress', expect.any(Function));
      const handler = add.mock.calls.at(-1)?.[1] as unknown as () => boolean | null | undefined;
      let handled: boolean | null | undefined;
      await act(async () => {
        handled = handler();
      });
      // Returning true tells Android the press was handled: the screen stays, only Edit mode ends.
      expect(handled).toBe(true);
      expect(mockRouter.push).not.toHaveBeenCalled();
      expect(screen.queryByTestId('my-list-edit-bar')).toBeNull();
      add.mockRestore();
    });

    it('leaving the tab leaves Edit mode', async () => {
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      await act(async () => mockBlurs.forEach((blur) => blur()));
      expect(screen.queryByTestId('my-list-edit-bar')).toBeNull();
    });
  });

  describe('empty state (5.1-I)', () => {
    it('removing everything → "Your list is empty", Edit hidden, Go to Home', async () => {
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      await fireEvent.press(screen.getByText(MY_LIST_COPY.selectAll));
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await fireEvent.press(screen.getByTestId('my-list-remove'));

      const heading = screen.getByRole('heading', { name: MY_LIST_COPY.emptyTitle });
      expect(heading).toHaveProp('aria-level', 2);
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      expect((focus.mock.calls[0]?.[0] as { props?: { children?: unknown } })?.props?.children).toBe(MY_LIST_COPY.emptyTitle);
      focus.mockRestore();
      expect(screen.queryByTestId('my-list-edit')).toBeNull();
      expect(screen.queryByTestId('my-list-edit-bar')).toBeNull();
      expect(live()).toHaveTextContent('6 series removed');

      await fireEvent.press(screen.getByRole('button', { name: MY_LIST_COPY.goHome }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    });

    it('nothing saved → the empty state straight away', async () => {
      useSavesStore.setState({ savedIds: {}, savedMeta: {} });
      await renderMyList();
      expect(screen.getByText(MY_LIST_COPY.emptyBody)).toBeTruthy();
      expect(screen.queryByTestId('my-list-edit')).toBeNull();
    });
  });

  describe('Liked segment and sync', () => {
    it('Liked (R20) replaces the grid, hides Edit and leaves Edit mode; it is empty until a series is liked', async () => {
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      await fireEvent.press(screen.getByTestId('my-list-tab-liked'));
      expect(screen.getByTestId('my-list-tab-liked')).toBeSelected();
      expect(await screen.findByTestId('liked-empty')).toBeTruthy();
      expect(screen.queryByTestId('my-list-edit')).toBeNull();
      expect(screen.queryByTestId('my-list-edit-bar')).toBeNull();
      await act(async () => useLikesStore.getState().like('ceo-secret-bride'));
      expect(screen.queryByTestId('liked-empty')).toBeNull();
      expect(screen.getByRole('link', { name: /CEO/ })).toBeTruthy();
      await fireEvent.press(screen.getByTestId('my-list-tab-saved'));
      expect(cardIds()).toHaveLength(6);
    });

    it('saving / unsaving on another screen (Series page, Player, For You) shows here at once', async () => {
      await renderMyList();
      // What the Series page bookmark / For You Save / Player rail call (`useSeriesSave(id, released).toggle`).
      await act(async () => useSavesStore.getState().toggle('ceo-secret-bride', 60));
      expect(cardIds()).not.toContain('ceo-secret-bride');
      await act(async () => useSavesStore.getState().toggle('saas-vs-bahu', 60));
      // Newest save first.
      expect(cardIds()[0]).toBe('saas-vs-bahu');
      expect(useSavesStore.getState().savedMeta['saas-vs-bahu']?.seenReleasedCount).toBe(60);
    });

    it('unsaving here unsaves everywhere (same store)', async () => {
      await renderMyList();
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      await fireEvent.press(card('ghar-wapsi'));
      await fireEvent.press(screen.getByTestId('my-list-remove'));
      // `useSeriesSave` reads exactly this flag.
      expect(useSavesStore.getState().savedIds['ghar-wapsi']).toBeUndefined();
    });
  });

  describe('targets', () => {
    it('Edit, the segments, the edit bar buttons and Undo are at least 44 px tall', async () => {
      await renderMyList();
      const tall = (node: Parameters<typeof flat>[0]) => {
        const style = flat(node);
        expect(Number(style.minHeight ?? style.height)).toBeGreaterThanOrEqual(44);
      };
      const pressStyle = (node: { props: { style?: unknown } }) => ({
        props: { style: typeof node.props.style === 'function' ? (node.props.style as (s: object) => unknown)({ pressed: false, hovered: false }) : node.props.style },
      });
      tall(pressStyle(screen.getByTestId('my-list-edit')));
      tall(pressStyle(screen.getByTestId('my-list-tab-saved')));
      await fireEvent.press(screen.getByTestId('my-list-edit'));
      tall(pressStyle(screen.getByTestId('my-list-select-all')));
      tall(pressStyle(screen.getByTestId('my-list-remove')));
      await fireEvent.press(card('monsoon-hearts'));
      await fireEvent.press(screen.getByTestId('my-list-remove'));
      tall(pressStyle(screen.getByTestId('my-list-undo')));
    });
  });
});

