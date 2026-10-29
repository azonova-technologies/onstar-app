import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, FlatList } from 'react-native';

import {
  EPISODES_SHEET_COPY,
  PHONE_PLAYER_COPY,
  PLAYER_MENU_COPY,
  SHEET_COPY,
  UNLOCK_COPY,
  UP_NEXT_TIMING,
} from '@/constants/player';
import { ROUTES, seriesEpisodeHref, seriesHref } from '@/constants/routes';
import { PLAYER_COPY, SERIES_COPY } from '@/constants/series';
import { shareSeries } from '@/features/for-you/share-series';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { PlayerScreen } from '@/features/player/PlayerScreen';
import { useAutoplayNextSetting } from '@/features/player/use-autoplay-next-setting';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { SETTINGS_DEFAULTS } from '@/constants/settings';
import { useSettingsStore } from '@/features/settings/settings-store';
import { mockNetwork, NetworkStateType } from '@/test-support/expo-network-mock';
import { fetchSeriesDetail, seriesDetailFrom } from '@/features/series/series-detail';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { createQueryClient } from '@/lib/query-client';
import { episodeVideoUrl } from '@/lib/video-source';
import { playerOf, resetMockPlayers, mockPlayers, type MockVideoPlayer } from '@/test-support/expo-video-mock';
import { makeSeries } from '@/test-utils/series';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
  setParams: jest.fn(),
};
let mockParams: Record<string, string | undefined> = {};
const mockRedirect = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => true,
  Redirect: (props: { href: unknown }) => {
    mockRedirect(props.href);
    return null;
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
// Up next ticks are set per test (timing itself: use-up-next.test). SLOW keeps the card up while a
// test reads it; FAST lets the real countdown reach 0 quickly. The mock is a plain object the tests
// change through `setTick` (a getter would be read once, when Babel's object spread builds the mock).
const SLOW_TICK = 60_000;
const FAST_TICK = 10;
jest.mock('@/constants/player', () => {
  const actual = jest.requireActual<typeof import('@/constants/player')>('@/constants/player');
  return { ...actual, UP_NEXT_TIMING: { ...actual.UP_NEXT_TIMING, tickMs: 60_000 } };
});
const setTick = (ms: number) => {
  (UP_NEXT_TIMING as { tickMs: number }).tickMs = ms;
};
jest.mock('@/hooks/use-reduced-motion', () => ({ useReducedMotion: jest.fn() }));
jest.mock('@/features/for-you/share-series', () => ({ shareSeries: jest.fn() }));
jest.mock('@/features/player/use-autoplay-next-setting', () => ({ useAutoplayNextSetting: jest.fn() }));
jest.mock('@/features/series/series-detail', () => ({
  ...jest.requireActual('@/features/series/series-detail'),
  fetchSeriesDetail: jest.fn(),
}));

const fetchMock = jest.mocked(fetchSeriesDetail);
const realFetch = jest.requireActual<typeof import('@/features/series/series-detail')>(
  '@/features/series/series-detail',
).fetchSeriesDetail;

/** "The CEO’s Secret Bride": 60 episodes, sample viewer at EP 12 0:42 → 1–12 open, 13+ locked. */
const BRIDE = 'ceo-secret-bride';
const BRIDE_TITLE = 'The CEO’s Secret Bride';
const PAGE = 800;

const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
let client = createQueryClient();

async function renderPlayer(params: Record<string, string | undefined>) {
  mockParams = params;
  await render(
    <QueryClientProvider client={client}>
      <PlayerScreen />
    </QueryClientProvider>,
  );
}

const heading = (episode: number, title = BRIDE_TITLE) =>
  screen.findByRole('heading', { name: PLAYER_COPY.title(title, episode) });
/** The player of the episode on screen. */
const activePlayer = (): MockVideoPlayer =>
  playerOf(within(screen.getByTestId('player-video')).getByTestId('mock-video-view'));
const playerFor = (episode: number) => mockPlayers.filter((player) => player.source === episodeVideoUrl(BRIDE, episode)).at(-1);
const liveRegion = () => screen.getAllByTestId('toast-live-region').at(-1)!;

/** Lets pending fetches (a save's refetch, a query behind a redirect) land inside the test. */
const settle = () =>
  act(async () => {
    await flushNotifications();
    await client.refetchQueries({ type: 'active' });
    await flushNotifications();
  });

/** Plays the given player to its end and lets the end-of-episode save and refetch land. */
async function endEpisode(player: MockVideoPlayer) {
  await act(async () => {
    player.emit('playToEnd');
    await flushNotifications();
    await client.refetchQueries({ type: 'active' });
    await flushNotifications();
  });
}

/** A swipe: the pager settles on `episode`'s page. */
async function swipeTo(episode: number) {
  const scroller = screen.getByTestId('for-you-feed-scroller');
  await fireEvent(screen.getByTestId('for-you-feed-list'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 375, height: PAGE } },
  });
  await fireEvent.scroll(scroller, {
    nativeEvent: {
      contentOffset: { x: 0, y: (episode - 1) * PAGE },
      contentSize: { width: 375, height: PAGE * 60 },
      layoutMeasurement: { width: 375, height: PAGE },
    },
  });
}

beforeEach(() => {
  setTick(SLOW_TICK);
  jest.clearAllMocks();
  fetchMock.mockImplementation(realFetch);
  jest.mocked(useLayoutMetrics).mockReturnValue({ isWide: false, contentWidth: 375 });
  jest.mocked(useReducedMotion).mockReturnValue(false);
  jest.mocked(useAutoplayNextSetting).mockReturnValue(true);
  jest.mocked(shareSeries).mockResolvedValue('copied');
  mockRouter.canGoBack.mockReturnValue(true);
  useLikesStore.setState({ likedIds: {} });
  useWatchProgressStore.setState({ records: {} });
  useSettingsStore.setState({ values: { ...SETTINGS_DEFAULTS }, saving: {} });
  mockNetwork.state = { type: NetworkStateType.WIFI };
  resetMockPlayers();
  client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
});

afterEach(async () => {
  // A save invalidates the series query; let that refetch land inside the test.
  await act(async () => {
    await flushNotifications();
    await client.refetchQueries({ type: 'active' });
    await flushNotifications();
  });
});

describe('PlayerScreen — layout (wireframe 3.2)', () => {
  it('plays ?ep= full screen: h1, Next line, rail, speed / CC / Auto, ⋯', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    expect(await heading(3)).toHaveProp('aria-level', 1);

    const player = activePlayer();
    expect(player.source).toBe(episodeVideoUrl(BRIDE, 3));
    expect(player.play).toHaveBeenCalled();
    // The player group (the stage's tap surface carries the same name for VoiceOver / TalkBack).
    expect(screen.getAllByLabelText(PLAYER_COPY.region(BRIDE_TITLE, 3)).some((node) => node.props.role === 'group')).toBe(true);
    expect(screen.getByTestId('player-caption')).toHaveTextContent('EP 3 / 60 · Next: EP 4');
    expect(screen.getByTestId('player-caption')).toHaveProp('aria-label', 'Episode 3 of 60. Next: episode 4');
    expect(screen.getByTestId('player-scrubber')).toHaveProp('aria-label', PLAYER_COPY.progress);
    expect(screen.getByTestId('player-speed')).toHaveTextContent('1.0×');
    expect(screen.getByRole('button', { name: PLAYER_COPY.captionsLabel })).toBeTruthy();
    expect(screen.getByRole('button', { name: PLAYER_COPY.qualityLabel })).toBeTruthy();
    expect(screen.getByTestId('like-button')).toBeTruthy();
    expect(screen.getByRole('button', { name: PHONE_PLAYER_COPY.more })).toBeTruthy();
    // Phones have no full screen button: the page already is.
    expect(screen.queryByTestId('player-fullscreen')).toBeNull();
  });

  it('EP 12: "Next: EP 13 (locked)", read as "Next: episode 13, locked"', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    expect(screen.getByTestId('player-caption')).toHaveTextContent('EP 12 / 60 · Next: EP 13 (locked)');
    expect(screen.getByTestId('player-caption')).toHaveProp('aria-label', 'Episode 12 of 60. Next: episode 13, locked');
  });

  it('CC / Auto / ⋯ items show their coming-soon messages; Share copies the link', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await fireEvent.press(screen.getByRole('button', { name: PLAYER_COPY.captionsLabel }));
    expect(liveRegion()).toHaveTextContent(SERIES_COPY.captionsSoon);
    await fireEvent.press(screen.getByRole('button', { name: PLAYER_COPY.qualityLabel }));
    expect(liveRegion()).toHaveTextContent(SERIES_COPY.qualitySoon);
    await fireEvent.press(screen.getByRole('button', { name: `Share ${BRIDE_TITLE}` }));
    await waitFor(() => expect(liveRegion()).toHaveTextContent(SERIES_COPY.linkCopied));

    await fireEvent.press(screen.getByRole('button', { name: PHONE_PLAYER_COPY.more }));
    await fireEvent.press(screen.getByRole('menuitem', { name: PLAYER_MENU_COPY.report }));
    expect(liveRegion()).toHaveTextContent(PLAYER_MENU_COPY.reportSoon);
    await fireEvent.press(screen.getByRole('button', { name: PHONE_PLAYER_COPY.more }));
    await fireEvent.press(screen.getByRole('menuitem', { name: PLAYER_MENU_COPY.goToSeries }));
    expect(mockRouter.push).toHaveBeenCalledWith(seriesHref(BRIDE));
  });

  it('⋯ Autoplay settings opens Settings (6.2-C)', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await fireEvent.press(screen.getByRole('button', { name: PHONE_PLAYER_COPY.more }));
    await fireEvent.press(screen.getByRole('menuitem', { name: PLAYER_MENU_COPY.autoplaySettings }));

    expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.settings);
  });

  it('the quality chip shows the Settings choice, capped by Data saver on mobile data (6.2-D, E)', async () => {
    useSettingsStore.setState({ values: { ...SETTINGS_DEFAULTS, videoQuality: '720p' } });
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    expect(screen.getAllByRole('button', { name: PLAYER_COPY.qualityValueLabel('720p') }).length).toBeGreaterThan(0);

    mockNetwork.state = { type: NetworkStateType.CELLULAR };
    await act(async () => useSettingsStore.setState({ values: { ...SETTINGS_DEFAULTS, dataSaver: true } }));
    expect(screen.getAllByRole('button', { name: PLAYER_COPY.qualityValueLabel('480p') }).length).toBeGreaterThan(0);

    await act(async () => useSettingsStore.setState({ values: { ...SETTINGS_DEFAULTS } }));
    expect(screen.getAllByRole('button', { name: PLAYER_COPY.qualityLabel }).length).toBeGreaterThan(0);
  });

  it('speed cycles and carries to the next episode', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await fireEvent.press(screen.getByTestId('player-speed'));
    expect(activePlayer().playbackRate).toBe(1.25);
    await swipeTo(4);
    expect(activePlayer().playbackRate).toBe(1.25);
  });
});

describe('PlayerScreen — swipe (rule 1)', () => {
  it('keeps at most 3 players: previous, active (playing) and next (preloaded, paused)', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    // Once measured, the list draws the pages around the active one.
    await swipeTo(3);
    const sources = mockPlayers.map((player) => player.source);
    expect(new Set(sources)).toEqual(new Set([2, 3, 4].map((episode) => episodeVideoUrl(BRIDE, episode))));
    expect(screen.getAllByTestId('mock-video-view', { includeHiddenElements: true }).length).toBeLessThanOrEqual(3);
    expect(playerFor(4)?.play).not.toHaveBeenCalled();
  });

  it('swipe up → next: URL, h1, live region, old paused, new plays from 0', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await swipeTo(3);
    const old = activePlayer();
    await swipeTo(4);

    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '4' });
    expect(await heading(4)).toBeTruthy();
    expect(liveRegion()).toHaveTextContent('Episode 4 of 60');
    expect(old.pause).toHaveBeenCalled();
    expect(activePlayer().source).toBe(episodeVideoUrl(BRIDE, 4));
    expect(activePlayer().play).toHaveBeenCalled();
    expect(screen.getAllByTestId('mock-video-view', { includeHiddenElements: true }).length).toBeLessThanOrEqual(3);
  });

  it('swipe down → previous; past EP 1 stays on EP 1', async () => {
    await renderPlayer({ id: BRIDE, ep: '2' });
    await heading(2);
    await swipeTo(1);
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ ep: '1' });
    await swipeTo(0);
    expect(mockRouter.setParams).toHaveBeenCalledTimes(1);
    expect(await heading(1)).toBeTruthy();
  });

  it('swipe onto a locked episode: locked state, no player, Unlock sheet; × then swipe back plays EP 12', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    await swipeTo(13);

    expect(screen.getByTestId('locked-page-13')).toBeTruthy();
    expect(playerFor(13)).toBeUndefined();
    const sheet = screen.getByTestId('unlock-sheet');
    expect(within(sheet).getByRole('heading', { name: 'EP 13 is locked' })).toBeTruthy();
    expect(liveRegion()).toHaveTextContent('Episode 13 is locked');

    await fireEvent.press(screen.getByRole('button', { name: UNLOCK_COPY.close }));
    expect(screen.queryByTestId('unlock-sheet')).toBeNull();
    // The locked page's own button reopens it.
    await fireEvent.press(screen.getByRole('button', { name: PHONE_PLAYER_COPY.unlockButtonLabel(13) }));
    expect(screen.getByTestId('unlock-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: UNLOCK_COPY.close }));

    await swipeTo(12);
    expect(await heading(12)).toBeTruthy();
    expect(activePlayer().source).toBe(episodeVideoUrl(BRIDE, 12));
  });

  it('the Unlock sheet pauses the video while open; its buttons only toast', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    const twelve = activePlayer();
    await endEpisode(twelve);
    expect(screen.getByTestId('unlock-sheet')).toBeTruthy();
    twelve.play.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.goVip }));
    expect(liveRegion()).toHaveTextContent(SERIES_COPY.subscriptionSoon);
    expect(twelve.play).not.toHaveBeenCalled();
  });
});

describe('PlayerScreen — taps', () => {
  it('a tap on the video pauses (after the double-tap window); rail taps never do', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    const player = activePlayer();

    await fireEvent.press(screen.getByTestId('like-button'));
    await fireEvent.press(screen.getByTestId('save-button'));
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(player.pause).not.toHaveBeenCalled();
    expect(screen.queryByTestId('player-centre-play', { includeHiddenElements: true })).toBeNull();

    await fireEvent.press(screen.getByTestId('player-tap-surface'));
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(player.pause).toHaveBeenCalled();
    expect(screen.getByTestId('player-centre-play', { includeHiddenElements: true })).toBeTruthy();
  });

  it('double tap likes (3.2-A) without pausing', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    const player = activePlayer();
    const surface = screen.getByTestId('player-tap-surface');
    await fireEvent.press(surface);
    await fireEvent.press(surface);
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(useLikesStore.getState().likedIds[BRIDE]).toBe(true);
    expect(player.pause).not.toHaveBeenCalled();
  });
});

describe('PlayerScreen — Up next (3.5)', () => {
  const label = () => screen.getByTestId('up-next-label');
  const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  it('end with the next episode open: Up next over the last frame (card, buttons, one announcement)', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    expect(screen.getByTestId('up-next')).toBeTruthy();
    expect(within(screen.getByTestId('up-next-card')).getByText('EP 4')).toBeTruthy();
    expect(screen.getByTestId('up-next-cliffhanger')).toHaveTextContent('Someone at the office already knows their secret.');
    expect(screen.getByRole('button', { name: 'Play episode 4 now' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel autoplay' })).toBeTruthy();
    // The player's own controls give way to the overlay; the top bar stays.
    expect(screen.queryByTestId('player-scrubber')).toBeNull();
    expect(screen.getByTestId('player-top-bar')).toBeTruthy();
    expect(label()).toHaveTextContent('UP NEXT · PLAYING IN 5');
    expect(liveRegion()).toHaveTextContent('Up next: Episode 4, playing in 5 seconds');
    expect(mockRouter.setParams).not.toHaveBeenCalled();
  });

  it('at 0 it plays EP 4 through the swipe path (URL, h1, announcement, playing), once', async () => {
    setTick(FAST_TICK);
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    await waitFor(() => expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '4' }));
    expect(mockRouter.setParams).toHaveBeenCalledTimes(1);
    expect(await heading(4)).toBeTruthy();
    expect(activePlayer().play).toHaveBeenCalled();
    expect(liveRegion()).toHaveTextContent('Episode 4 of 60');
    expect(screen.queryByTestId('up-next')).toBeNull();
  });

  it('Play now: EP 4 at once; focus goes to the new page’s Episodes button (3.5-H)', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    const playNow = screen.getByRole('button', { name: 'Play episode 4 now' });
    await fireEvent(playNow, 'focus');
    expect(label()).toHaveTextContent('UP NEXT · PAUSED');
    expect(liveRegion()).toHaveTextContent('Countdown paused');
    await fireEvent.press(playNow);
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '4' });
    expect(await heading(4)).toBeTruthy();
    await waitFor(() =>
      expect((focus.mock.calls.at(-1)?.[0] as unknown as { props?: { testID?: string } })?.props).toMatchObject({
        testID: 'episodes-button',
      }),
    );
    focus.mockRestore();
  });

  it('Cancel with focus on it: focus moves to Next: EP 4', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    const cancel = screen.getByRole('button', { name: 'Cancel autoplay' });
    await fireEvent(cancel, 'focus');
    await fireEvent.press(cancel);
    await waitFor(() =>
      expect((focus.mock.calls.at(-1)?.[0] as unknown as { props?: { testID?: string } })?.props).toMatchObject({
        testID: 'up-next-next',
      }),
    );
    focus.mockRestore();
  });

  it('Cancel: stays on EP 3 with Watch again (from 0) and Next: EP 4', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    const ended = activePlayer();
    await endEpisode(ended);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel autoplay' }));
    await wait(100);
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: PLAYER_COPY.title(BRIDE_TITLE, 3) })).toBeTruthy();
    expect(screen.getByText('EP 3 FINISHED')).toBeTruthy();

    ended.play.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Watch episode 3 again' }));
    expect(ended.seeks.at(-1)).toBe(0);
    expect(ended.play).toHaveBeenCalled();
    expect(screen.queryByTestId('up-next-overlay')).toBeNull();
    expect(screen.getByTestId('player-scrubber')).toBeTruthy();
  });

  it('after Cancel, Next: EP 4 plays it', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel autoplay' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Play next episode, episode 4' }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '4' });
  });

  it('the ⋯ menu holds the countdown; closing it resumes', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    await fireEvent.press(screen.getByRole('button', { name: PHONE_PLAYER_COPY.more }));
    setTick(FAST_TICK);
    const held = label().props.children;
    await wait(150);
    expect(label().props.children).toBe(held);
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('menuitem', { name: PLAYER_MENU_COPY.close }));
    await waitFor(() => expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '4' }));
  });

  it('a swipe during Up next drops it and goes where the swipe went', async () => {
    // The card stays up without a countdown, so the swipe can't race it (the timed case: use-up-next.test).
    jest.mocked(useAutoplayNextSetting).mockReturnValue(false);
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    await swipeTo(2);
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '2' });
    await wait(150);
    expect(mockRouter.setParams).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('up-next')).toBeNull();
  });

  it('Reduce Motion: the same text countdown, nothing animated', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    expect(label()).toHaveTextContent('UP NEXT · PLAYING IN 5');
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('screen reader on: no countdown; Play now waits for the viewer (3.5-G)', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await settle();
    await endEpisode(activePlayer());
    expect(label()).toHaveTextContent(/^UP NEXT$/);
    expect(liveRegion()).toHaveTextContent('Up next: Episode 4');
    await wait(150);
    expect(mockRouter.setParams).not.toHaveBeenCalled();
  });

  it('autoplay setting off: the card without a countdown, with Dismiss', async () => {
    jest.mocked(useAutoplayNextSetting).mockReturnValue(false);
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await endEpisode(activePlayer());
    expect(label()).toHaveTextContent(/^UP NEXT$/);
    await wait(150);
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss up next' }));
    expect(screen.getByRole('button', { name: 'Play next episode, episode 4' })).toBeTruthy();
  });

  it('end with the next episode locked: no Up next, the Unlock sheet as in 3.2 (3.5-A)', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    await endEpisode(activePlayer());
    expect(screen.queryByTestId('up-next-overlay')).toBeNull();
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    expect(within(screen.getByTestId('unlock-sheet')).getByRole('heading', { name: 'EP 13 is locked' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: PLAYER_COPY.title(BRIDE_TITLE, 12) })).toBeTruthy();
  });

  describe('last released episode', () => {
    const others = [
      makeSeries({ id: 'r1', title: 'Romance One', genre: 'romance', likeCount: 30 }),
      makeSeries({ id: 'x1', title: 'Thriller One', genre: 'thriller', likeCount: 90 }),
      makeSeries({ id: 'r2', title: 'Romance Two', genre: 'romance', likeCount: 20 }),
      makeSeries({ id: 'x2', title: 'Thriller Two', genre: 'thriller', likeCount: 10 }),
    ];

    it('completed: "You finished it" + 3 similar series (same genre first, not this one); a card opens it', async () => {
      const short = makeSeries({ id: BRIDE, title: 'Short', genre: 'romance', episodeCount: 3, releasedEpisodeCount: 3, freeEpisodes: 3 });
      fetchMock.mockResolvedValue(seriesDetailFrom([short, ...others], [], { seriesId: BRIDE }));
      await renderPlayer({ id: BRIDE, ep: '3' });
      await heading(3, 'Short');
      await endEpisode(activePlayer());
      expect(mockRouter.setParams).not.toHaveBeenCalled();
      expect(screen.queryByTestId('unlock-sheet')).toBeNull();
      expect(screen.getByRole('heading', { name: 'You finished it' })).toBeTruthy();
      expect(screen.getByTestId('up-next-finished-body')).toHaveTextContent('You’ve watched all 3 episodes of Short.');
      const similar = within(screen.getByTestId('up-next-similar'));
      expect(similar.getAllByRole('link')).toHaveLength(3);
      expect(similar.getByRole('link', { name: /^Romance One/ })).toBeTruthy();
      expect(similar.getByRole('link', { name: /^Romance Two/ })).toBeTruthy();
      expect(similar.getByRole('link', { name: /^Thriller One/ })).toBeTruthy();
      expect(similar.queryByRole('link', { name: /^Short/ })).toBeNull();
      await fireEvent.press(similar.getByRole('link', { name: /^Romance One/ }));
      expect(mockRouter.push).toHaveBeenCalledWith(seriesHref('r1'));
      await fireEvent.press(screen.getByRole('button', { name: 'Go to series page' }));
      expect(mockRouter.push).toHaveBeenLastCalledWith(seriesHref(BRIDE));
    });

    it('ongoing: "You’re all caught up" with the next episode coming soon', async () => {
      const ongoing = makeSeries({
        id: BRIDE,
        title: 'Ongoing',
        status: 'ongoing',
        episodeCount: 50,
        releasedEpisodeCount: 3,
        freeEpisodes: 3,
      });
      fetchMock.mockResolvedValue(seriesDetailFrom([ongoing, ...others], [], { seriesId: BRIDE }));
      await renderPlayer({ id: BRIDE, ep: '3' });
      await heading(3, 'Ongoing');
      expect(screen.getByTestId('player-caption')).toHaveTextContent('EP 3 / 50 · Latest episode');
      await endEpisode(activePlayer());
      expect(screen.getByRole('heading', { name: 'You’re all caught up' })).toBeTruthy();
      expect(screen.getByTestId('up-next-finished-body')).toHaveTextContent('EP 4 of 50 is coming soon. Until then, try these:');
    });
  });
});

describe('PlayerScreen — progress (rule 3)', () => {
  it('without ?ep= resumes the saved episode at the saved second (sample EP 12 at 0:42)', async () => {
    await renderPlayer({ id: BRIDE });
    await heading(12);
    const player = activePlayer();
    player.duration = 118;
    await act(async () => player.emit('statusChange', { status: 'readyToPlay' }));
    expect(player.seeks.at(-1)).toBe(42);
  });

  it('?ep= of the saved episode resumes there; another episode starts at 0', async () => {
    useWatchProgressStore.getState().save({ seriesId: BRIDE, episodeNumber: 5, positionSeconds: 30, durationSeconds: 60 });
    await renderPlayer({ id: BRIDE, ep: '5' });
    await heading(5);
    const five = activePlayer();
    five.duration = 60;
    await act(async () => five.emit('statusChange', { status: 'readyToPlay' }));
    expect(five.seeks.at(-1)).toBe(30);
    expect(playerFor(6)?.seeks).toEqual([]);
  });

  it('saves on pause and when the episode changes; Home / Series follow it', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    const three = activePlayer();
    three.duration = 60;
    await act(async () => three.emit('timeUpdate', { currentTime: 20 }));
    await fireEvent.press(screen.getByRole('button', { name: PLAYER_COPY.pause }));
    await waitFor(() => expect(useWatchProgressStore.getState().records[BRIDE]).toMatchObject({ episodeNumber: 3, positionSeconds: 20 }));
    await settle();

    await act(async () => three.emit('timeUpdate', { currentTime: 25 }));
    await swipeTo(4);
    await waitFor(() => expect(useWatchProgressStore.getState().records[BRIDE]?.positionSeconds).toBe(25));
    await settle();
    // Still more than the sample's EP 12: the furthest episode keeps EP 5–12 open.
    expect(useWatchProgressStore.getState().records[BRIDE].furthestEpisodeNumber).toBe(3);
    const detail = await realFetch({ seriesId: BRIDE });
    expect(detail.progress).toMatchObject({ episodeNumber: 3, positionSeconds: 25, furthestEpisodeNumber: 12 });
    expect(detail.episodes[11].isLocked).toBe(false);
  });

  it('doesn’t report the 0:00 before the resume seek, so it can’t overwrite 0:42', async () => {
    await renderPlayer({ id: BRIDE });
    await heading(12);
    const player = activePlayer();
    await act(async () => player.emit('timeUpdate', { currentTime: 0 }));
    await fireEvent.press(screen.getByRole('button', { name: PLAYER_COPY.pause }));
    await act(flushNotifications);
    expect(useWatchProgressStore.getState().records[BRIDE]).toBeUndefined();
  });
});

describe('PlayerScreen — ?ep=, states and Back', () => {
  it('a locked ?ep= shows the locked state and the Unlock sheet (3.1-AD)', async () => {
    await renderPlayer({ id: 'monsoon-hearts', ep: '9' });
    await waitFor(() => expect(screen.getByTestId('locked-page-9')).toBeTruthy());
    expect(screen.getByTestId('unlock-sheet')).toBeTruthy();
    // EP 8 and EP 10 are locked too (EP 1–4 free): no player at all.
    expect(mockPlayers).toHaveLength(0);
  });

  it('an invalid ?ep= resumes the saved episode', async () => {
    await renderPlayer({ id: BRIDE, ep: '999' });
    expect(await heading(12)).toBeTruthy();
  });

  it('desktop width: redirects to the Series page at that episode', async () => {
    jest.mocked(useLayoutMetrics).mockReturnValue({ isWide: true, contentWidth: 960 });
    await renderPlayer({ id: BRIDE, ep: '5' });
    expect(mockRedirect).toHaveBeenCalledWith(seriesEpisodeHref(BRIDE, 5));
    await settle();
    await renderPlayer({ id: BRIDE });
    expect(mockRedirect).toHaveBeenLastCalledWith(seriesHref(BRIDE));
    await settle();
  });

  it('unknown series: not found with Go to Home', async () => {
    await renderPlayer({ id: 'nope', ep: '1' });
    expect(screen.getByRole('heading', { name: SERIES_COPY.notFound })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Go to Home' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
  });

  it('load error: message + Try again', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await renderPlayer({ id: BRIDE, ep: '1' });
    expect(await screen.findByText(SERIES_COPY.errorBody)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.retry }));
    expect(await heading(1)).toBeTruthy();
  });

  it('video error: message + Try again (a fresh player)', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await act(async () => activePlayer().emit('statusChange', { status: 'error' }));
    expect(screen.getByText(PLAYER_COPY.cantPlay)).toBeTruthy();
    const before = mockPlayers.length;
    await fireEvent.press(screen.getByRole('button', { name: PLAYER_COPY.retry }));
    expect(mockPlayers.length).toBe(before + 1);
  });

  it('Back: previous screen; opened by URL → the Series page (3.2 Q2)', async () => {
    await renderPlayer({ id: BRIDE, ep: '1' });
    await fireEvent.press(await screen.findByRole('button', { name: SERIES_COPY.back }));
    expect(mockRouter.back).toHaveBeenCalled();
    mockRouter.canGoBack.mockReturnValue(false);
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.back }));
    expect(mockRouter.replace).toHaveBeenCalledWith(seriesHref(BRIDE));
  });
});

describe('PlayerScreen — accessibility', () => {
  it('stage actions: Next / Previous episode, activate and magic tap toggle playback', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    const surface = screen.getByTestId('player-tap-surface');
    expect(surface.props.accessibilityActions.map((action: { name: string }) => action.name)).toEqual([
      'activate',
      'magicTap',
      'nextEpisode',
      'previousEpisode',
    ]);
    const player = activePlayer();
    await fireEvent(surface, 'accessibilityAction', { nativeEvent: { actionName: 'magicTap' } });
    expect(player.pause).toHaveBeenCalled();

    await fireEvent(surface, 'accessibilityAction', { nativeEvent: { actionName: 'nextEpisode' } });
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ ep: '4' });
    await fireEvent(screen.getByTestId('player-tap-surface'), 'accessibilityAction', {
      nativeEvent: { actionName: 'previousEpisode' },
    });
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ ep: '3' });
  });

  it('off-screen pages are hidden from screen readers and hold no controls', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    expect(screen.getByTestId('player-page-4', { includeHiddenElements: true })).toHaveProp(
      'importantForAccessibility',
      'no-hide-descendants',
    );
    expect(screen.getAllByTestId('player-scrubber')).toHaveLength(1);
  });

  it('Reduce Motion: moves between episodes cut instead of sliding', async () => {
    const scrollTo = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await swipeTo(3);
    await fireEvent(screen.getByTestId('player-tap-surface'), 'accessibilityAction', {
      nativeEvent: { actionName: 'nextEpisode' },
    });
    expect(scrollTo).toHaveBeenLastCalledWith({ offset: 3 * PAGE, animated: false });

    jest.mocked(useReducedMotion).mockReturnValue(false);
    await fireEvent(screen.getByTestId('player-tap-surface'), 'accessibilityAction', {
      nativeEvent: { actionName: 'nextEpisode' },
    });
    expect(scrollTo).toHaveBeenLastCalledWith({ offset: 4 * PAGE, animated: true });
    scrollTo.mockRestore();
  });
});

describe('PlayerScreen — Episodes sheet (3.3)', () => {
  const openSheet = async () => {
    await fireEvent.press(screen.getByRole('button', { name: `Episodes of ${BRIDE_TITLE}` }));
    return screen.getByTestId('episodes-sheet');
  };
  const sheetKey = (name: string) => within(screen.getByTestId('episodes-sheet')).getByRole('button', { name });
  /** Props of every element focus was moved to, in order. */
  const focusTargets = () =>
    jest
      .mocked(AccessibilityInfo.sendAccessibilityEvent)
      .mock.calls.map(([node]) => (node as unknown as { props?: { testID?: string; role?: string } } | null)?.props);

  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
  });
  afterEach(() => jest.mocked(AccessibilityInfo.sendAccessibilityEvent).mockRestore());

  it('the rail’s Episodes opens it: named dialog, focus on its heading, video paused, one live region', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    const twelve = activePlayer();
    const sheet = await openSheet();

    expect(sheet).toHaveProp('aria-label', EPISODES_SHEET_COPY.heading);
    expect(within(sheet).getByRole('heading', { name: 'Episodes' })).toBeTruthy();
    expect(screen.getByTestId('episodes-subtitle')).toHaveTextContent(`${BRIDE_TITLE} · 60 episodes · Completed`);
    await waitFor(() => expect(focusTargets().at(-1)).toMatchObject({ role: 'heading' }));
    expect(twelve.pause).toHaveBeenCalled();
    // The page's live region goes quiet; only the sheet's speaks (3.2-O).
    expect(screen.getAllByTestId('toast-live-region')).toHaveLength(1);
    expect(screen.queryByTestId('unlock-sheet')).toBeNull();
  });

  it('current key filled and selected; locked keys show the lock and are named "locked"; range 1–30', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    await openSheet();
    expect(sheetKey('Episode 12, now playing')).toBeSelected();
    expect(within(sheetKey('Episode 13, locked')).getByTestId('episode-key-lock')).toBeTruthy();
    expect(within(sheetKey('Episode 7')).queryByTestId('episode-key-lock')).toBeNull();
    expect(within(screen.getByTestId('episodes-sheet')).getByRole('radio', { name: '1–30' })).toBeChecked();
  });

  it('a locked key only shows the toast: no Unlock sheet, no navigation, nothing unlocks', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    await openSheet();
    await fireEvent.press(sheetKey('Episode 13, locked'));

    expect(liveRegion()).toHaveTextContent(SERIES_COPY.subscriptionSoon);
    expect(screen.getByTestId('episodes-sheet')).toBeTruthy();
    expect(screen.queryByTestId('unlock-sheet')).toBeNull();
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: PLAYER_COPY.title(BRIDE_TITLE, 12) })).toBeTruthy();
    expect(sheetKey('Episode 13, locked')).toBeTruthy();
    expect(useWatchProgressStore.getState().records[BRIDE]).toBeUndefined();
    const detail = await realFetch({ seriesId: BRIDE });
    expect(detail.episodes[12].isLocked).toBe(true);
  });

  it('Auto-unlock: the toast, and the box stays unchecked', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    await openSheet();
    const box = screen.getByRole('checkbox', { name: EPISODES_SHEET_COPY.autoUnlock });
    expect(box).not.toBeChecked();
    await fireEvent.press(box);
    expect(liveRegion()).toHaveTextContent(SERIES_COPY.subscriptionSoon);
    expect(screen.getByRole('checkbox', { name: EPISODES_SHEET_COPY.autoUnlock })).not.toBeChecked();
    expect(screen.getByTestId('episodes-sheet')).toBeTruthy();
  });

  it('an open key closes the sheet and jumps like a swipe: URL, h1, announcement, from 0, saves the old one', async () => {
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    const three = activePlayer();
    three.duration = 60;
    await act(async () => three.emit('timeUpdate', { currentTime: 20 }));
    await openSheet();
    await fireEvent.press(sheetKey('Episode 4'));

    expect(screen.queryByTestId('episodes-sheet')).toBeNull();
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '4' });
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(await heading(4)).toBeTruthy();
    expect(liveRegion()).toHaveTextContent('Episode 4 of 60');
    await waitFor(() =>
      expect(useWatchProgressStore.getState().records[BRIDE]).toMatchObject({ episodeNumber: 3, positionSeconds: 20 }),
    );
    await settle();

    // The pager lands on EP 4. (Jest's list only draws pages near the start, so longer jumps are
    // checked in the browser; the pager itself is 3.2's.)
    await swipeTo(4);
    expect(activePlayer().source).toBe(episodeVideoUrl(BRIDE, 4));
    expect(activePlayer().play).toHaveBeenCalled();
    // From 0: any seek it made is to the start.
    expect(activePlayer().seeks.every((second) => second === 0)).toBe(true);
    // Focus goes back to the rail's Episodes button on the new page.
    await waitFor(() => expect(focusTargets().at(-1)).toMatchObject({ testID: 'episodes-button' }));
  });

  it('the saved episode starts at its saved second (3.2 progress rules)', async () => {
    useWatchProgressStore.getState().save({ seriesId: BRIDE, episodeNumber: 4, positionSeconds: 30, durationSeconds: 60 });
    await renderPlayer({ id: BRIDE, ep: '3' });
    await heading(3);
    await openSheet();
    await fireEvent.press(sheetKey('Episode 4'));
    expect(await heading(4)).toBeTruthy();
    await swipeTo(4);
    const four = activePlayer();
    four.duration = 60;
    await act(async () => four.emit('statusChange', { status: 'readyToPlay' }));
    expect(four.seeks.at(-1)).toBe(30);
  });

  it('the current key just closes: no navigation, playback carries on', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    const twelve = activePlayer();
    await openSheet();
    twelve.play.mockClear();
    await fireEvent.press(sheetKey('Episode 12, now playing'));

    expect(screen.queryByTestId('episodes-sheet')).toBeNull();
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    expect(activePlayer()).toBe(twelve);
    expect(twelve.play).toHaveBeenCalled();
  });

  it('stays paused on close when it was paused before opening (3.3-A)', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    const twelve = activePlayer();
    await fireEvent.press(screen.getByRole('button', { name: PLAYER_COPY.pause }));
    await openSheet();
    twelve.play.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: SHEET_COPY.close }));
    expect(twelve.play).not.toHaveBeenCalled();
  });

  it.each([
    ['×', () => fireEvent.press(screen.getByRole('button', { name: SHEET_COPY.close }))],
    ['the backdrop', () => fireEvent.press(screen.getByTestId('episodes-backdrop', { includeHiddenElements: true }))],
    ['Escape / Android back', () => fireEvent(screen.getByTestId('episodes-modal'), 'requestClose')],
  ])('%s closes it and focus returns to the rail’s Episodes button', async (_, close) => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    await openSheet();
    await close();
    expect(screen.queryByTestId('episodes-sheet')).toBeNull();
    await waitFor(() => expect(focusTargets().at(-1)).toMatchObject({ testID: 'episodes-button' }));
    expect(mockRouter.setParams).not.toHaveBeenCalled();
  });

  it('default range: the chip that holds the current episode', async () => {
    useWatchProgressStore.getState().save({ seriesId: BRIDE, episodeNumber: 35, positionSeconds: 0, durationSeconds: 60 });
    await renderPlayer({ id: BRIDE, ep: '35' });
    await heading(35);
    const sheet = await openSheet();
    expect(within(sheet).getByRole('radio', { name: '31–60' })).toBeChecked();
    expect(sheetKey('Episode 35, now playing')).toBeSelected();
    await fireEvent.press(within(sheet).getByRole('radio', { name: '1–30' }));
    expect(sheetKey('Episode 1')).toBeTruthy();
  });

  it('Reduce Motion: no slide', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    await openSheet();
    expect(screen.getByTestId('episodes-modal')).toHaveProp('animationType', 'none');
  });

  it('3.2 unchanged: an episode ending before a locked one opens the Unlock sheet, not this one', async () => {
    await renderPlayer({ id: BRIDE, ep: '12' });
    await heading(12);
    await endEpisode(activePlayer());
    expect(screen.getByTestId('unlock-sheet')).toBeTruthy();
    expect(screen.queryByTestId('episodes-sheet')).toBeNull();
  });
});
