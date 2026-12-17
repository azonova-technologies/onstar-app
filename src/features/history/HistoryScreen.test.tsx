import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { HISTORY_COPY, HISTORY_LAYOUT } from '@/constants/history';
import { gridColumns, HOME_LAYOUT, posterCardWidth } from '@/constants/home';
import { MY_LIST_COPY } from '@/constants/my-list';
import { resumeHref, ROUTES, seriesHref } from '@/constants/routes';
import { Colors } from '@/constants/theme';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { MOCK_SAVED_SERIES } from '@/data/mock-my-list';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { MyListScreen } from '@/features/my-list/MyListScreen';
import { saveWatchProgress } from '@/features/progress/watch-progress';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import type { LayoutMetrics } from '@/types/home';

const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const mockRouter = { push: jest.fn(), navigate: jest.fn(), setParams: jest.fn() };
/** What `useLocalSearchParams` returns: `?tab=history` unless a test changes it. */
const mockParams: { tab?: string } = {};
/** Each focus-effect clean-up, so a test can "leave the tab". */
const mockBlurs: (() => void)[] = [];

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParams,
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

const layout = jest.mocked(useLayoutMetrics);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };
const SAMPLE_IDS = Object.fromEntries(Object.keys(MOCK_SAVED_SERIES).map((id) => [id, true as const]));
const HISTORY_IDS = MOCK_HOME_FEED.continueWatching.map((item) => item.series.id);
const [CEO, BADLA, REBORN] = HISTORY_IDS;
const GHAR = HISTORY_IDS[6];
const title = (id: string) => MOCK_HOME_FEED.catalogue.find((series) => series.id === id)?.title ?? id;

let client = createQueryClient();

async function renderHistory() {
  await render(
    <QueryClientProvider client={client}>
      <MyListScreen />
    </QueryClientProvider>,
  );
  await screen.findByTestId('history-list');
}

const rowIds = () =>
  screen
    .queryAllByTestId(/^history-row-(?!open|slide|progress)/)
    .map((node) => String(node.props.testID).replace('history-row-', ''));
const openRow = (id: string) => screen.getByTestId(`history-row-open-${id}`);
const nameOf = (node: { props: Record<string, unknown> }) => (node.props['aria-label'] ?? node.props.accessibilityLabel) as string;
const live = () => screen.getByTestId('toast-live-region');
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const removeVia = (id: string) => fireEvent(openRow(id), 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });

describe('History (5.2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBlurs.length = 0;
    mockParams.tab = 'history';
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    useSavesStore.setState({ savedIds: { ...SAMPLE_IDS }, savedMeta: { ...MOCK_SAVED_SERIES } });
    useWatchProgressStore.setState({ records: {}, hidden: {} });
    useAuthStore.setState({ session: null, status: 'ready' });
    jest.mocked(useColorScheme).mockReturnValue('dark');
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  describe('list', () => {
    it('?tab=history: My List (h1), Clear instead of Edit, History selected, one row per series newest first', async () => {
      await renderHistory();
      expect(screen.getByRole('heading', { name: MY_LIST_COPY.title })).toHaveProp('aria-level', 1);
      expect(screen.getByRole('button', { name: HISTORY_COPY.clearLabel })).toBeTruthy();
      expect(screen.queryByTestId('my-list-edit')).toBeNull();
      expect(screen.getByTestId('my-list-tab-history')).toBeSelected();
      expect(rowIds()).toEqual(HISTORY_IDS);
    });

    it('meta lines: EP · relative time, or Finished', async () => {
      await renderHistory();
      const meta = (id: string) =>
        within(screen.getByTestId(`history-row-${id}`)).getByText(/^EP \d+/, { includeHiddenElements: true }).props.children;
      expect(meta(CEO)).toBe('EP 12 · 2 h ago');
      expect(meta(BADLA)).toBe('EP 24 · Yesterday');
      expect(meta(REBORN)).toBe('EP 3 · 3 days ago');
      expect(meta(GHAR)).toBe('EP 45 · Finished');
    });

    it('one element per row with a full name and a "Remove from history" action', async () => {
      await renderHistory();
      expect(nameOf(openRow(CEO))).toBe(`${title(CEO)}, episode 12, watched 2 hours ago. Resume.`);
      expect(nameOf(openRow(GHAR))).toBe(`${title(GHAR)}, episode 45, finished. Open series.`);
      expect(openRow(CEO).props.accessibilityActions).toEqual([{ name: 'remove', label: HISTORY_COPY.removeAction }]);
      // ▶ repeats the row's job, so screen readers skip it; no web Remove button on native.
      expect(screen.getByTestId(`history-play-${CEO}`, { includeHiddenElements: true })).toBeTruthy();
      expect(screen.queryByTestId(`history-remove-${CEO}`)).toBeNull();
    });

    it('bars: furthest / planned total; full when finished', async () => {
      await renderHistory();
      const bar = (id: string) =>
        flat(within(screen.getByTestId(`history-row-${id}`)).getByTestId('history-row-progress', { includeHiddenElements: true })).width;
      expect(bar(CEO)).toBe('20%');
      expect(bar(GHAR)).toBe('100%');
    });

    it('progress saved on this device puts the series on top as "Just now"', async () => {
      await saveWatchProgress({ seriesId: REBORN, episodeNumber: 4, positionSeconds: 10, durationSeconds: 100 });
      await renderHistory();
      expect(rowIds()[0]).toBe(REBORN);
      expect(nameOf(openRow(REBORN))).toBe(`${title(REBORN)}, episode 4, watched just now. Resume.`);
    });

    it('light and dark colours', async () => {
      await renderHistory();
      expect(flat(screen.getByText(title(CEO), { includeHiddenElements: true })).color).toBe(Colors.dark.text);
      expect(flat(screen.getByText('EP 12 · 2 h ago', { includeHiddenElements: true })).color).toBe(Colors.dark.textSecondary);
      expect(flat(screen.getByTestId(`history-row-slide-${CEO}`)).backgroundColor).toBe(Colors.dark.background);
    });

    it('dark theme', async () => {
      jest.mocked(useColorScheme).mockReturnValue('dark');
      await renderHistory();
      expect(flat(screen.getByText(title(CEO), { includeHiddenElements: true })).color).toBe(Colors.dark.text);
      expect(flat(screen.getByText('EP 12 · 2 h ago', { includeHiddenElements: true })).color).toBe(Colors.dark.textSecondary);
      expect(flat(screen.getByTestId(`history-row-slide-${CEO}`)).backgroundColor).toBe(Colors.dark.background);
    });

    it('phone: full-width rows, posters at the grid card size, 16 px inside; ≥ 44 px targets', async () => {
      await renderHistory();
      // Same inputs as MyListScreen on a phone: the row poster matches the grid card size used app-wide.
      const innerWidth = 375 - HOME_LAYOUT.mobileGutter * 2;
      const cardWidth = posterCardWidth(innerWidth, gridColumns(innerWidth, false));
      const rowHeight =
        Math.round(cardWidth / HOME_LAYOUT.posterAspectRatio) + (HISTORY_LAYOUT.rowHeight - HISTORY_LAYOUT.thumbHeight);
      expect(flat(screen.getByTestId(`history-row-${CEO}`))).toMatchObject({ width: 375, height: rowHeight });
      expect(flat(screen.getByTestId(`history-row-slide-${CEO}`)).paddingHorizontal).toBe(16);
      const play = flat(screen.getByTestId(`history-play-${CEO}`, { includeHiddenElements: true }));
      expect(play.height).toBeGreaterThanOrEqual(44);
      expect(flat(screen.getByTestId('history-clear')).minHeight).toBeGreaterThanOrEqual(44);
    });

    it('desktop: rows capped at 720 px, posters at the grid card size, Clear on the right', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderHistory();
      // Same inputs as MyListScreen: the row poster matches the grid card size used site-wide.
      const innerWidth = (DESKTOP.contentWidth ?? 0) - HOME_LAYOUT.wideGutter * 2;
      const cardWidth = posterCardWidth(innerWidth, gridColumns(innerWidth, true));
      const rowHeight =
        Math.round(cardWidth / HOME_LAYOUT.posterAspectRatio) + (HISTORY_LAYOUT.wideRowHeight - HISTORY_LAYOUT.wideThumbHeight);
      expect(flat(screen.getByTestId(`history-row-${CEO}`))).toMatchObject({ width: 720, height: rowHeight });
      expect(screen.getByTestId('history-clear')).toBeTruthy();
    });
  });

  describe('taps (5.2-D)', () => {
    it('row and ▶ both resume an in-progress series (Continue watching\'s link)', async () => {
      await renderHistory();
      await fireEvent.press(openRow(CEO));
      expect(mockRouter.push).toHaveBeenLastCalledWith(resumeHref(CEO));
      await fireEvent.press(screen.getByTestId(`history-play-${CEO}`, { includeHiddenElements: true }));
      expect(mockRouter.push).toHaveBeenCalledTimes(2);
      expect(mockRouter.push).toHaveBeenLastCalledWith(resumeHref(CEO));
    });

    it('a finished series opens its Series page', async () => {
      await renderHistory();
      await fireEvent.press(openRow(GHAR));
      expect(mockRouter.push).toHaveBeenLastCalledWith(seriesHref(GHAR));
    });
  });

  describe('remove (5.2-E, F)', () => {
    it('the custom action removes the row: announced once, focus to the row below', async () => {
      await renderHistory();
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await removeVia(CEO);
      expect(rowIds()).toEqual(HISTORY_IDS.slice(1));
      expect(live()).toHaveTextContent(HISTORY_COPY.removed);
      expect(screen.getByTestId('my-list-undo-toast')).toBeTruthy();
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      expect(String((focus.mock.calls[0]?.[0] as { props?: { testID?: string } })?.props?.testID)).toBe(`history-row-open-${BADLA}`);
      focus.mockRestore();
      expect(useWatchProgressStore.getState().hidden).toHaveProperty(CEO);
    });

    it('the swipe-revealed Remove button removes too', async () => {
      await renderHistory();
      await fireEvent.press(screen.getByTestId(`history-swipe-remove-${BADLA}`, { includeHiddenElements: true }));
      expect(rowIds()).not.toContain(BADLA);
    });

    it('Undo puts it back in its place: "Put back", focus on it', async () => {
      await renderHistory();
      await removeVia(BADLA);
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await fireEvent.press(screen.getByRole('button', { name: HISTORY_COPY.undoRemoveLabel }));
      expect(rowIds()).toEqual(HISTORY_IDS);
      expect(live()).toHaveTextContent(HISTORY_COPY.restored);
      await waitFor(() => expect(focus).toHaveBeenCalled());
      expect(String((focus.mock.calls.at(-1)?.[0] as { props?: { testID?: string } })?.props?.testID)).toBe(`history-row-open-${BADLA}`);
      focus.mockRestore();
      expect(screen.queryByTestId('my-list-undo-toast')).toBeNull();
    });

    it('Undo goes after 5 s, but not while it has focus', async () => {
      await renderHistory();
      jest.useFakeTimers();
      try {
        await removeVia(CEO);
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
        // The removal stands.
        expect(rowIds()).not.toContain(CEO);
      } finally {
        jest.useRealTimers();
      }
    });

    it('removing keeps progress and My List statuses (Saved still reads "episode 12 of 60")', async () => {
      await renderHistory();
      await removeVia(CEO);
      await fireEvent.press(screen.getByTestId('my-list-tab-saved'));
      await screen.findByTestId('my-list-grid');
      expect(nameOf(screen.getByTestId(`my-list-card-${CEO}`))).toBe(`${title(CEO)}, episode 12 of 60. Resume.`);
      expect(mockRouter.setParams).toHaveBeenLastCalledWith({ tab: 'saved' });
    });

    it('watching it again brings the row back on top', async () => {
      await renderHistory();
      await removeVia(CEO);
      await act(async () => {
        await saveWatchProgress({ seriesId: CEO, episodeNumber: 12, positionSeconds: 50, durationSeconds: 100 });
        await client.invalidateQueries();
      });
      await waitFor(() => expect(rowIds()[0]).toBe(CEO));
    });
  });

  describe('Clear (5.2-G) and empty state (5.2-H)', () => {
    it('Clear empties History at once: empty heading focused, announced, Clear hidden', async () => {
      await renderHistory();
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await fireEvent.press(screen.getByRole('button', { name: HISTORY_COPY.clearLabel }));
      expect(rowIds()).toEqual([]);
      expect(screen.getByRole('heading', { name: HISTORY_COPY.emptyTitle })).toHaveProp('aria-level', 2);
      expect(screen.getByText(HISTORY_COPY.emptyBody)).toBeTruthy();
      expect(screen.queryByTestId('history-clear')).toBeNull();
      expect(live()).toHaveTextContent(HISTORY_COPY.cleared);
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      expect((focus.mock.calls[0]?.[0] as { props?: { children?: unknown } })?.props?.children).toBe(HISTORY_COPY.emptyTitle);
      focus.mockRestore();
    });

    it('Undo after Clear puts every row back', async () => {
      await renderHistory();
      await fireEvent.press(screen.getByTestId('history-clear'));
      await fireEvent.press(screen.getByRole('button', { name: HISTORY_COPY.undoClearLabel }));
      expect(rowIds()).toEqual(HISTORY_IDS);
      expect(live()).toHaveTextContent(HISTORY_COPY.restored);
    });

    it('removing the last row → empty state; Go to Home', async () => {
      useWatchProgressStore.setState({ hidden: Object.fromEntries(HISTORY_IDS.slice(1).map((id) => [id, 'x'])) });
      await renderHistory();
      expect(rowIds()).toEqual([CEO]);
      await removeVia(CEO);
      expect(screen.getByTestId('history-empty')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: HISTORY_COPY.goHome }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    });

    it('nothing watched → the empty state straight away, no Clear', async () => {
      useWatchProgressStore.setState({ hidden: Object.fromEntries(HISTORY_IDS.map((id) => [id, 'x'])) });
      await renderHistory();
      expect(screen.getByTestId('history-empty')).toBeTruthy();
      expect(screen.queryByTestId('history-clear')).toBeNull();
    });
  });

  describe('segments (5.2-I, J)', () => {
    it('no ?tab → Saved; switching shows History with Clear, and updates the URL', async () => {
      mockParams.tab = undefined;
      await render(
        <QueryClientProvider client={client}>
          <MyListScreen />
        </QueryClientProvider>,
      );
      await screen.findByTestId('my-list-grid');
      expect(screen.getByTestId('my-list-edit')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('my-list-tab-history'));
      expect(mockRouter.setParams).toHaveBeenCalledWith({ tab: 'history' });
      expect(await screen.findByTestId('history-list')).toBeTruthy();
      expect(screen.getByTestId('history-clear')).toBeTruthy();
      expect(screen.queryByTestId('my-list-edit')).toBeNull();
    });

    it('switching to Saved drops History\'s Undo (the removal stands)', async () => {
      await renderHistory();
      await removeVia(CEO);
      expect(screen.getByTestId('my-list-undo-toast')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('my-list-tab-saved'));
      expect(screen.queryByTestId('my-list-undo-toast')).toBeNull();
      await fireEvent.press(screen.getByTestId('my-list-tab-history'));
      expect(screen.queryByTestId('my-list-undo-toast')).toBeNull();
      expect(rowIds()).not.toContain(CEO);
    });

    it('leaving the tab drops Undo too', async () => {
      await renderHistory();
      await removeVia(CEO);
      await act(async () => mockBlurs.forEach((blur) => blur()));
      expect(screen.queryByTestId('my-list-undo-toast')).toBeNull();
    });

    it('relative times refresh every minute while History is open', async () => {
      jest.useFakeTimers({ now: Date.now() });
      try {
        await renderHistory();
        await saveWatchProgress({ seriesId: REBORN, episodeNumber: 4, positionSeconds: 10, durationSeconds: 100 });
        await act(async () => {
          await client.invalidateQueries();
        });
        await waitFor(() => expect(nameOf(openRow(REBORN))).toContain('just now'));
        // The save lands just after the minute timer started, so 3 ticks read "2 minutes".
        await act(async () => jest.advanceTimersByTime(3 * 60_000));
        expect(nameOf(openRow(REBORN))).toContain('2 minutes ago');
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
