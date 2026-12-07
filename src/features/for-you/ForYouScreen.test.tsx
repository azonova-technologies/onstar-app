import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { AppState, type AppStateStatus } from 'react-native';

import { FOR_YOU_COPY, FOR_YOU_TIMING } from '@/constants/for-you';
import { playerHref, ROUTES } from '@/constants/routes';
import { MOCK_FOR_YOU_SERIES } from '@/data/mock-for-you';
import { fetchForYouFeed, formatCount, NO_PREFERENCES, orderForYouFeed, pageOf } from '@/features/for-you/for-you-feed';
import { ForYouScreen } from '@/features/for-you/ForYouScreen';
import { shareSeries } from '@/features/for-you/share-series';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import { deferred } from '@/test-support/deferred';
import { playerOf, resetMockPlayers } from '@/test-support/expo-video-mock';
import type { LayoutMetrics } from '@/types/home';

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const mockRouter = { push: jest.fn(), navigate: jest.fn() };

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useIsFocused: jest.fn(() => true),
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  };
});
jest.mock('expo-status-bar', () => ({ setStatusBarStyle: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
jest.mock('@/hooks/use-reduced-motion', () => ({ useReducedMotion: jest.fn() }));
jest.mock('@/features/for-you/share-series', () => ({ shareSeries: jest.fn() }));
jest.mock('@/features/for-you/for-you-feed', () => ({
  ...jest.requireActual('@/features/for-you/for-you-feed'),
  fetchForYouFeed: jest.fn(),
}));

const fetchFeed = jest.mocked(fetchForYouFeed);
const layout = jest.mocked(useLayoutMetrics);
const reducedMotion = jest.mocked(useReducedMotion);
const focused = jest.mocked(useIsFocused);
const share = jest.mocked(shareSeries);

const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };
const PAGE_HEIGHT = 700;
const ORDERED = orderForYouFeed(MOCK_FOR_YOU_SERIES, NO_PREFERENCES);
const realFetch = jest.requireActual<typeof import('@/features/for-you/for-you-feed')>(
  '@/features/for-you/for-you-feed',
).fetchForYouFeed;

let client = createQueryClient();

async function renderForYou() {
  await render(
    <QueryClientProvider client={client}>
      <ForYouScreen />
    </QueryClientProvider>,
  );
}

/** Wait for the feed, then give the list its size (onLayout) so it renders cards. */
async function renderFeed() {
  await renderForYou();
  const list = await screen.findByTestId('for-you-feed-list');
  await fireEvent(list, 'layout', { nativeEvent: { layout: { width: 375, height: PAGE_HEIGHT } } });
  await screen.findByTestId(`for-you-card-${ORDERED[0].id}`);
}

async function renderDesktop() {
  layout.mockReturnValue(DESKTOP);
  await renderForYou();
  const stage = await screen.findByTestId('for-you-desktop-stage');
  await fireEvent(stage, 'layout', { nativeEvent: { layout: { width: 960, height: 800 } } });
  await screen.findByTestId('for-you-player-box');
}

// Desktop keeps preloaded cards mounted but hidden from screen readers, so look past aria-hidden.
const ALL = { includeHiddenElements: true } as const;
const card = (index: number) => screen.getByTestId(`for-you-card-${ORDERED[index].id}`, ALL);
const playerAt = (index: number) => playerOf(within(card(index)).getByTestId('mock-video-view', ALL));

async function swipeTo(index: number) {
  const scroller = screen.getByTestId('for-you-feed-scroller');
  // FlatList only renders cards past the first batch once it knows its own size.
  await fireEvent(scroller, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 375, height: PAGE_HEIGHT } } });
  await fireEvent(scroller, 'contentSizeChange', 375, PAGE_HEIGHT * 20);
  await fireEvent.scroll(scroller, {
    nativeEvent: {
      contentOffset: { x: 0, y: index * PAGE_HEIGHT },
      contentSize: { width: 375, height: PAGE_HEIGHT * 20 },
      layoutMeasurement: { width: 375, height: PAGE_HEIGHT },
    },
  });
}

/** Wait out the double-tap window so a single tap fires. */
const afterTapWindow = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, FOR_YOU_TIMING.doubleTapMs + 30)));

jest.mock('@/components/ui/Sheet', () => ({
  Sheet: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => (visible ? children : null),
}));

describe('ForYouScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetMockPlayers();
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    reducedMotion.mockReturnValue(false);
    focused.mockReturnValue(true);
    fetchFeed.mockImplementation(realFetch);
    share.mockResolvedValue('shared');
    useAuthStore.setState({ session: null, status: 'ready' });
    useLikesStore.setState({ likedIds: {} });
    useSavesStore.setState({ savedIds: {} });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('shows a named loading indicator, then the first series playing EP 1', async () => {
    const gate = deferred();
    fetchFeed.mockImplementationOnce(async (input) => {
      await gate.promise;
      return realFetch(input);
    });
    await renderForYou();
    expect(screen.getByLabelText(FOR_YOU_COPY.loading)).toBeTruthy();

    await act(async () => gate.resolve());

    await renderFeedAfterLoading();
    const first = ORDERED[0];
    expect(screen.getByRole('heading', { name: FOR_YOU_COPY.title })).toHaveProp('aria-level', 1);
    expect(within(card(0)).getByRole('heading', { name: first.title })).toBeTruthy();
    expect(within(card(0)).getByText(/^EP 1 · /)).toBeTruthy();
    expect(within(card(0)).getByText(first.hook)).toHaveProp('numberOfLines', 2);
    expect(playerAt(0).play).toHaveBeenCalled();
    expect(playerAt(0).muted).toBe(false);
    expect(setStatusBarStyle).toHaveBeenCalledWith('light');
  });

  it('preloads the next card without playing it', async () => {
    await renderFeed();
    expect(playerAt(1).play).not.toHaveBeenCalled();
    expect(playerAt(1).pause).toHaveBeenCalled();
  });

  it('names the card for screen readers and offers next / previous / play / like actions', async () => {
    await renderFeed();
    const surface = within(card(0)).getByTestId('for-you-tap-surface');
    expect(surface.props.accessibilityLabel).toMatch(new RegExp(`^${ORDERED[0].title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, EP 1, `));
    expect(surface.props.accessibilityActions.map((action: { name: string }) => action.name)).toEqual(
      expect.arrayContaining(['activate', 'next', 'previous', 'like']),
    );

    await fireEvent(surface, 'accessibilityAction', { nativeEvent: { actionName: 'next' } });
    await waitFor(() => expect(playerAt(1).play).toHaveBeenCalled());

    await fireEvent(within(card(1)).getByTestId('for-you-tap-surface'), 'accessibilityAction', {
      nativeEvent: { actionName: 'like' },
    });
    expect(useLikesStore.getState().likedIds[ORDERED[1].id]).toBe(true);
  });

  it('pauses on a single tap, with a play indicator and an announcement, and resumes on the next', async () => {
    await renderFeed();
    const player = playerAt(0);

    await fireEvent.press(within(card(0)).getByTestId('for-you-tap-surface'));
    expect(player.pause).not.toHaveBeenCalled();
    await afterTapWindow();

    expect(player.pause).toHaveBeenCalled();
    expect(within(card(0)).getByTestId('paused-indicator', { includeHiddenElements: true })).toBeTruthy();
    expect(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.play })).toBeTruthy();
    expect(screen.getByTestId('for-you-live-region')).toHaveTextContent(FOR_YOU_COPY.paused);

    player.play.mockClear();
    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.play }));
    expect(player.play).toHaveBeenCalled();
    expect(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.pause })).toBeTruthy();
  });

  it('likes on a double tap without pausing, and a second double tap never unlikes', async () => {
    await renderFeed();
    const player = playerAt(0);
    const surface = within(card(0)).getByTestId('for-you-tap-surface');
    const likes = ORDERED[0].likeCount;

    await fireEvent.press(surface);
    await fireEvent.press(surface);
    expect(within(card(0)).getByTestId('heart-burst', { includeHiddenElements: true })).toBeTruthy();
    await afterTapWindow();
    await fireEvent.press(surface);
    await fireEvent.press(surface);
    await afterTapWindow();

    expect(player.pause).not.toHaveBeenCalled();
    const heart = within(card(0)).getByTestId('like-button');
    expect(heart).toHaveProp('aria-pressed', true);
    expect(heart).toHaveAccessibleName(FOR_YOU_COPY.likeLabel(formatCount(likes + 1)));
  });

  it('toggles the like with the heart button', async () => {
    await renderFeed();
    const heart = () => within(card(0)).getByTestId('like-button');
    const likes = ORDERED[0].likeCount;

    expect(heart()).toHaveProp('aria-pressed', false);
    await fireEvent.press(heart());
    expect(heart()).toHaveProp('aria-pressed', true);
    expect(within(card(0)).getByText(formatCount(likes + 1), { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(heart());
    expect(heart()).toHaveProp('aria-pressed', false);
    expect(heart()).toHaveAccessibleName(FOR_YOU_COPY.likeLabel(formatCount(likes)));
  });

  it('swipes to the next series: the old video pauses and the new one plays from the start', async () => {
    await renderFeed();
    const first = playerAt(0);
    const second = playerAt(1);
    second.currentTime = 3;

    await swipeTo(1);

    expect(second.currentTime).toBe(0);
    expect(second.play).toHaveBeenCalled();
    expect(first.pause).toHaveBeenCalled();
    expect(within(card(1)).getByTestId('feed-progress')).toBeTruthy();
  });

  it('shows the active video’s position in a progress bar', async () => {
    await renderFeed();
    const player = playerAt(0);
    await act(async () => player.emit('timeUpdate', { currentTime: player.duration / 2 }));
    expect(within(card(0)).getByTestId('feed-progress')).toHaveProp('aria-valuenow', 50);
    expect(within(card(0)).getByRole('progressbar')).toBeTruthy();
  });

  it('pauses when another tab shows and resumes on return', async () => {
    await renderFeed();
    const player = playerAt(0);

    focused.mockReturnValue(false);
    await screen.rerender(
      <QueryClientProvider client={client}>
        <ForYouScreen />
      </QueryClientProvider>,
    );
    expect(player.pause).toHaveBeenCalled();

    player.play.mockClear();
    focused.mockReturnValue(true);
    await screen.rerender(
      <QueryClientProvider client={client}>
        <ForYouScreen />
      </QueryClientProvider>,
    );
    expect(player.play).toHaveBeenCalled();
  });

  it('stays paused on return when the viewer had paused it', async () => {
    await renderFeed();
    const player = playerAt(0);
    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.pause }));

    focused.mockReturnValue(false);
    await screen.rerender(
      <QueryClientProvider client={client}>
        <ForYouScreen />
      </QueryClientProvider>,
    );
    player.play.mockClear();
    focused.mockReturnValue(true);
    await screen.rerender(
      <QueryClientProvider client={client}>
        <ForYouScreen />
      </QueryClientProvider>,
    );
    expect(player.play).not.toHaveBeenCalled();
  });

  it('pauses when the app goes to the background', async () => {
    let emit: (state: AppStateStatus) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      emit = listener as (state: AppStateStatus) => void;
      return { remove: jest.fn() };
    });
    await renderFeed();
    const player = playerAt(0);
    player.pause.mockClear();

    await act(async () => emit('background'));
    expect(player.pause).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it.each([
    ['on', true],
    ['not known yet', null],
  ])('does not autoplay when reduced motion is %s, and shows a Play control', async (_label, value) => {
    reducedMotion.mockReturnValue(value);
    await renderFeed();
    const player = playerAt(0);

    expect(player.play).not.toHaveBeenCalled();
    expect(within(card(0)).getByTestId('paused-indicator', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.play }));
    expect(player.play).toHaveBeenCalled();
  });

  it('shows no heart animation with reduced motion', async () => {
    reducedMotion.mockReturnValue(true);
    await renderFeed();
    const surface = within(card(0)).getByTestId('for-you-tap-surface');
    await fireEvent.press(surface);
    await fireEvent.press(surface);
    expect(screen.queryByTestId('heart-burst', { includeHiddenElements: true })).toBeNull();
    expect(within(card(0)).getByTestId('like-button')).toHaveProp('aria-pressed', true);
  });

  it('mutes and unmutes with the sound button', async () => {
    await renderFeed();
    const player = playerAt(0);
    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.mute }));
    expect(player.muted).toBe(true);
    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.unmute }));
    expect(player.muted).toBe(false);
  });

  it('opens the right places from the card', async () => {
    await renderFeed();
    const first = ORDERED[0];

    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.watchFullSeriesLabel(first.title) }));
    expect(mockRouter.push).toHaveBeenCalledWith(playerHref(first.id, 1));

    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.episodesLabel(first.title) }));
    // Episodes opens a sheet over the feed (R13); picking a number plays it.
    await fireEvent.press(screen.getByRole('button', { name: 'Episode 2' }));
    expect(mockRouter.push).toHaveBeenCalledWith(playerHref(first.id, 2));

    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.shareLabel(first.title) }));
    expect(share).toHaveBeenCalledWith(first);

    // Save is shared with the Series page bookmark / My List (3.1-N).
    const save = within(card(0)).getByRole('button', { name: FOR_YOU_COPY.saveLabel(first.title) });
    expect(save).toHaveProp('aria-pressed', false);
    await fireEvent.press(save);
    expect(useSavesStore.getState().savedIds[first.id]).toBe(true);
    expect(within(card(0)).getByTestId('save-button')).toHaveProp('aria-pressed', true);
    expect(mockRouter.push).toHaveBeenCalledTimes(2);
  });

  it('announces a copied link (web fallback)', async () => {
    share.mockResolvedValue('copied');
    await renderFeed();
    await fireEvent.press(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.shareLabel(ORDERED[0].title) }));
    await waitFor(() => expect(screen.getByTestId('for-you-live-region')).toHaveTextContent(FOR_YOU_COPY.linkCopied));
  });

  it('loads the next page as the viewer nears the end of the loaded cards', async () => {
    await renderFeed();
    expect(fetchFeed).toHaveBeenCalledTimes(1);
    await swipeTo(2);
    await waitFor(() => expect(fetchFeed).toHaveBeenCalledTimes(2));
    expect(fetchFeed).toHaveBeenLastCalledWith({ cursor: '5', preferences: NO_PREFERENCES });
  });

  it('offers a retry when the next page fails', async () => {
    fetchFeed.mockImplementation(async ({ cursor }) => {
      if (cursor) throw new Error('offline');
      return pageOf(ORDERED, null, 2);
    });
    await renderFeed();
    await swipeTo(1);
    await swipeTo(2);

    expect(await screen.findByTestId('feed-footer-load-more-failed')).toBeTruthy();
    expect(screen.getByRole('alert')).toHaveTextContent(FOR_YOU_COPY.loadMoreFailed);
    fetchFeed.mockImplementation(async ({ cursor }) => pageOf(ORDERED.slice(0, 3), cursor, 2));
    await fireEvent.press(screen.getByRole('button', { name: FOR_YOU_COPY.retry }));
    expect(await screen.findByTestId(`for-you-card-${ORDERED[2].id}`)).toBeTruthy();
  });

  it('shows an end page when nothing is left, with Start over and Back to Home', async () => {
    fetchFeed.mockImplementation(async ({ cursor }) => pageOf(ORDERED.slice(0, 2), cursor, 5));
    await renderFeed();
    await swipeTo(2);

    expect(await screen.findByRole('heading', { name: FOR_YOU_COPY.endTitle })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: FOR_YOU_COPY.backToHome }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);

    await fireEvent.press(screen.getByRole('button', { name: FOR_YOU_COPY.startOver }));
    // The first card's player was released while the end page showed; a fresh one starts playing.
    await waitFor(() => expect(playerAt(0).play).toHaveBeenCalled());

    // Scroll events from the jump back (passing card 1) don't count as the viewer swiping.
    await swipeTo(1);
    expect(within(card(0)).getByRole('button', { name: FOR_YOU_COPY.pause })).toBeTruthy();
    expect(within(card(1)).queryByRole('button', { name: FOR_YOU_COPY.pause })).toBeNull();
  });

  it('shows an error with Try again when the feed fails', async () => {
    fetchFeed.mockRejectedValueOnce(new Error('offline'));
    await renderForYou();

    expect(await screen.findByRole('alert')).toHaveTextContent(FOR_YOU_COPY.errorBody);
    expect(screen.getByRole('heading', { name: FOR_YOU_COPY.errorTitle })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: FOR_YOU_COPY.retry }));
    expect(await screen.findByTestId('for-you-feed-list')).toBeTruthy();
  });

  it('says so when the feed is empty', async () => {
    fetchFeed.mockResolvedValue({ items: [], nextCursor: null });
    await renderForYou();
    expect(await screen.findByText(FOR_YOU_COPY.emptyFeed)).toBeTruthy();
  });

  it('shows only a loading indicator before the web page knows its width', async () => {
    layout.mockReturnValue({ isWide: false, contentWidth: null });
    await renderForYou();
    await act(async () => flushNotifications());
    expect(screen.getByLabelText(FOR_YOU_COPY.loading)).toBeTruthy();
    expect(screen.queryByTestId('for-you-feed-list')).toBeNull();
  });

  describe('desktop (≥ 768 px)', () => {
    it('shows one centred player with the rail beside it and previous / next buttons', async () => {
      await renderDesktop();

      expect(screen.getAllByTestId('action-rail')).toHaveLength(1);
      expect(within(card(0)).queryByTestId('action-rail')).toBeNull();
      expect(screen.getByText(FOR_YOU_COPY.keyboardHint)).toBeTruthy();
      const box = screen.getByTestId('for-you-player-box');
      expect(box.props.style.width / box.props.style.height).toBeCloseTo(9 / 16, 1);
      expect(screen.getByRole('button', { name: FOR_YOU_COPY.previous })).toBeDisabled();
      expect(playerAt(0).play).toHaveBeenCalled();
    });

    it('moves with the next / previous buttons', async () => {
      await renderDesktop();
      await fireEvent.press(screen.getByRole('button', { name: FOR_YOU_COPY.next }));
      await waitFor(() => expect(playerAt(1).play).toHaveBeenCalled());
      expect(playerAt(0).pause).toHaveBeenCalled();

      await fireEvent.press(screen.getByRole('button', { name: FOR_YOU_COPY.previous }));
      expect(screen.getByRole('button', { name: FOR_YOU_COPY.previous })).toBeDisabled();
    });

    it('keeps the hidden preloaded cards away from screen readers', async () => {
      await renderDesktop();
      const layers = screen.getByTestId('for-you-player-box').children as unknown as { props: Record<string, unknown> }[];
      expect(layers.map((layer) => layer.props['aria-hidden'])).toEqual([false, true, true]);
    });
  });
});

/** The first test checks the loading state before cards exist, so it lays out the list itself. */
async function renderFeedAfterLoading() {
  const list = await screen.findByTestId('for-you-feed-list');
  await fireEvent(list, 'layout', { nativeEvent: { layout: { width: 375, height: PAGE_HEIGHT } } });
  await screen.findByTestId(`for-you-card-${ORDERED[0].id}`);
}
