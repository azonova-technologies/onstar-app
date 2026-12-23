import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { UP_NEXT_TIMING } from '@/constants/player';
import { genreHref, playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { PLAYER_COPY, SERIES_COPY } from '@/constants/series';
import { shareSeries } from '@/features/for-you/share-series';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { usePlayerKeyboard } from '@/features/player/use-player-keyboard';
import { desktopColumns } from '@/features/series/SeriesDesktop';
import { fetchSeriesDetail } from '@/features/series/series-detail';
import { SeriesScreen } from '@/features/series/SeriesScreen';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { createQueryClient } from '@/lib/query-client';
import { mockPlayers, resetMockPlayers } from '@/test-support/expo-video-mock';
import type { LayoutMetrics } from '@/types/home';
import type { PlayerKeyAction } from '@/types/series';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
  setParams: jest.fn(),
};
let mockParams: Record<string, string | undefined> = {};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => true,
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
/** How long a test waits for the real FAST countdown to reach 0 and the next episode to load. */
const UP_NEXT_WAIT_MS = 5_000;
jest.mock('@/constants/player', () => {
  const actual = jest.requireActual<typeof import('@/constants/player')>('@/constants/player');
  return { ...actual, UP_NEXT_TIMING: { ...actual.UP_NEXT_TIMING, tickMs: 60_000 } };
});
const setTick = (ms: number) => {
  (UP_NEXT_TIMING as { tickMs: number }).tickMs = ms;
};
jest.mock('@/hooks/use-reduced-motion', () => ({ useReducedMotion: jest.fn() }));
jest.mock('@/features/for-you/share-series', () => ({ shareSeries: jest.fn() }));
const mockTapHaptic = jest.fn();
jest.mock('@/lib/haptics', () => ({ tapHaptic: () => mockTapHaptic() }));
// The DOM keyboard listener is tested on its own; here we drive the actions it would send.
jest.mock('@/features/player/use-player-keyboard', () => ({ usePlayerKeyboard: jest.fn() }));
jest.mock('@/features/series/series-detail', () => ({
  ...jest.requireActual('@/features/series/series-detail'),
  fetchSeriesDetail: jest.fn(),
}));

const layout = jest.mocked(useLayoutMetrics);
const reducedMotion = jest.mocked(useReducedMotion);
const share = jest.mocked(shareSeries);
const keyboard = jest.mocked(usePlayerKeyboard);
const fetchMock = jest.mocked(fetchSeriesDetail);
const realFetch = jest.requireActual<typeof import('@/features/series/series-detail')>(
  '@/features/series/series-detail',
).fetchSeriesDetail;

const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };

/** "The CEO’s Secret Bride": Romance, 60 episodes, viewer at EP 12. "Monsoon Hearts": new viewer, 20 released. */
const RETURNING = 'ceo-secret-bride';
const NEW_VIEWER = 'monsoon-hearts';
const BRIDE = 'The CEO’s Secret Bride';

const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
let client = createQueryClient();

async function renderSeries(params: Record<string, string | undefined>, metrics: LayoutMetrics = PHONE) {
  layout.mockReturnValue(metrics);
  mockParams = params;
  await render(
    <QueryClientProvider client={client}>
      <SeriesScreen />
    </QueryClientProvider>,
  );
}

const loaded = () => waitFor(() => expect(screen.getByTestId('series-screen')).toBeTruthy());
const h1 = (name: string) => {
  const heading = screen.getByRole('heading', { name });
  expect(heading).toHaveProp('aria-level', 1);
  return heading;
};
const key = (name: string) => within(screen.getByTestId('episode-keys')).getByRole('button', { name });
const keyNames = () =>
  within(screen.getByTestId('episode-keys'))
    .getAllByRole('button')
    .map((item) => (item.props.accessibilityLabel ?? item.props['aria-label']) as string);
const chip = (name: string) => within(screen.getByTestId('episode-ranges')).getByRole('radio', { name });
// With the Unlock dialog open its own toast is drawn inside it, so read the newest live region.
const toastText = () => screen.getAllByTestId('toast-live-region').at(-1)!;
/** The Unlock dialog (3.2 §1.2) for an episode, named by its heading. */
const unlockDialog = (episode: number) => {
  const sheet = screen.getByTestId('unlock-sheet');
  expect(within(sheet).getByRole('heading', { name: SERIES_COPY.lockedTitle(episode) })).toBeTruthy();
  return sheet;
};
const closeDialog = async () => {
  await fireEvent.press(screen.getByTestId('unlock-close'));
  expect(screen.queryByTestId('unlock-sheet')).toBeNull();
};
const latestKeyboardAction = () => keyboard.mock.calls[keyboard.mock.calls.length - 1][2] as (a: PlayerKeyAction) => void;

beforeEach(() => {
  setTick(SLOW_TICK);
  jest.clearAllMocks();
  fetchMock.mockImplementation(realFetch);
  mockRouter.canGoBack.mockReturnValue(true);
  reducedMotion.mockReturnValue(true);
  share.mockResolvedValue('shared');
  useLikesStore.setState({ likedIds: {} });
  useSavesStore.setState({ savedIds: {} });
  // The player saves progress (3.2): each test starts with nothing saved.
  useWatchProgressStore.setState({ records: {} });
  resetMockPlayers();
  client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
});

afterEach(async () => {
  await act(flushNotifications);
});

describe('SeriesScreen — states (3.1-Q)', () => {
  it('shows only the named loading shell before the web page hydrates', async () => {
    await renderSeries({ id: RETURNING }, { isWide: false, contentWidth: null });
    expect(screen.getByLabelText(SERIES_COPY.loading)).toBeTruthy();
    expect(screen.queryByTestId('series-screen')).toBeNull();
    // The query still runs behind the shell; let it settle inside act() before teardown.
    await waitFor(() => expect(client.getQueryState(['series', { id: RETURNING }])?.status).toBe('success'));
  });

  it('unknown id: "Series not found" + Go to Home, without a request', async () => {
    await renderSeries({ id: 'nope' });
    expect(h1(SERIES_COPY.notFound)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Go to Home' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
  });

  it('load error: alert + Try again, then the page', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await renderSeries({ id: RETURNING });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(SERIES_COPY.errorBody));
    expect(h1(SERIES_COPY.errorTitle)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.retry }));
    await loaded();
    expect(h1(BRIDE)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('SeriesScreen — phone (3.1)', () => {
  it('new viewer: title, meta, Play EP 1, 1–4 open and the rest locked', async () => {
    await renderSeries({ id: NEW_VIEWER });
    await loaded();
    expect(h1('Monsoon Hearts')).toBeTruthy();
    // M2: the genre is its own badge, a link to it; the line carries the rest.
    expect(screen.getByText('20 of 50 episodes · Tamil · Ongoing')).toBeTruthy();
    await fireEvent.press(screen.getByRole('link', { name: 'Romance' }));
    expect(mockRouter.push).toHaveBeenCalledWith(genreHref('romance'));
    expect(screen.getByRole('button', { name: SERIES_COPY.playEpisode(1) })).toBeTruthy();
    expect(screen.getByText('EP 1–4 free')).toBeTruthy();

    // Released episodes only (20 of 50): one range, so no range picker; the keys show them all.
    expect(screen.queryByTestId('episode-ranges')).toBeNull();
    expect(keyNames().slice(0, 6)).toEqual([
      'Episode 1',
      'Episode 2',
      'Episode 3',
      'Episode 4',
      'Episode 5, locked',
      'Episode 6, locked',
    ]);
    expect(keyNames()).toHaveLength(20);
    // Phones don't fill a now-playing key.
    expect(keyNames().some((name) => name.includes('now playing'))).toBe(false);

    const episodes = screen.getByRole('heading', { name: SERIES_COPY.episodes });
    expect(episodes).toHaveProp('aria-level', 2);
    expect(screen.getByRole('heading', { name: SERIES_COPY.relatedPhone })).toHaveProp('aria-level', 2);
  });

  it('Play EP 1 opens the player at EP 1', async () => {
    await renderSeries({ id: NEW_VIEWER });
    await loaded();
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.playEpisode(1) }));
    expect(mockRouter.push).toHaveBeenCalledWith(playerHref(NEW_VIEWER, 1));
  });

  it('returning viewer: Continue EP 12; chips 1–30 / 31–60 default to the current range', async () => {
    await renderSeries({ id: RETURNING });
    await loaded();
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.continueEpisode(12) }));
    expect(mockRouter.push).toHaveBeenCalledWith(playerHref(RETURNING, 12));

    expect(chip('1–30')).toBeChecked();
    expect(chip('31–60')).not.toBeChecked();
    expect(keyNames()[11]).toBe('Episode 12');
    expect(keyNames()[12]).toBe('Episode 13, locked');

    await fireEvent.press(chip('31–60'));
    expect(chip('31–60')).toBeChecked();
    expect(keyNames()[0]).toBe('Episode 31, locked');
    expect(keyNames()).toHaveLength(30);
  });

  it('a locked key taps the haptic and shows the toast; an open key opens the player', async () => {
    await renderSeries({ id: RETURNING });
    await loaded();
    await fireEvent.press(key('Episode 13, locked'));
    expect(mockTapHaptic).toHaveBeenCalledTimes(1);
    expect(toastText()).toHaveTextContent(SERIES_COPY.subscriptionSoon);
    expect(mockRouter.push).not.toHaveBeenCalled();

    await fireEvent.press(key('Episode 3'));
    expect(mockTapHaptic).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith(playerHref(RETURNING, 3));
  });

  it('synopsis: 2 lines with More / Less (aria-expanded)', async () => {
    await renderSeries({ id: RETURNING });
    await loaded();
    expect(screen.getByTestId('synopsis')).toHaveProp('numberOfLines', 2);
    const more = screen.getByRole('button', { name: SERIES_COPY.synopsisToggleLabel(false) });
    expect(more).toBeCollapsed();
    expect(more).toHaveTextContent(SERIES_COPY.more);

    await fireEvent.press(more);
    const less = screen.getByRole('button', { name: SERIES_COPY.synopsisToggleLabel(true) });
    expect(less).toBeExpanded();
    expect(less).toHaveTextContent(SERIES_COPY.less);
    expect(screen.getByTestId('synopsis').props.numberOfLines).toBeUndefined();
  });

  it('Save toggles the shared save state; Share shares and announces a copied link', async () => {
    share.mockResolvedValue('copied');
    await renderSeries({ id: RETURNING });
    await loaded();
    const save = screen.getByRole('button', { name: SERIES_COPY.saveLabel(BRIDE) });
    expect(save).toHaveProp('aria-pressed', false);
    await fireEvent.press(save);
    expect(useSavesStore.getState().savedIds[RETURNING]).toBe(true);
    expect(screen.getByRole('button', { name: SERIES_COPY.saveLabel(BRIDE) })).toHaveProp('aria-pressed', true);
    // No Like / My List on phones (3.1-N).
    expect(screen.queryByTestId('series-like')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.shareLabel(BRIDE) }));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ id: RETURNING }));
    await waitFor(() => expect(toastText()).toHaveTextContent(SERIES_COPY.linkCopied));
  });

  it('Back goes back, or to Home when opened by URL', async () => {
    await renderSeries({ id: RETURNING });
    await loaded();
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.back }));
    expect(mockRouter.back).toHaveBeenCalled();

    mockRouter.canGoBack.mockReturnValue(false);
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.back }));
    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home);
  });

  it('a related poster opens that series as a new screen', async () => {
    await renderSeries({ id: RETURNING });
    await loaded();
    // Same genre first: the only other Romance series.
    await fireEvent.press(screen.getByRole('link', { name: 'Monsoon Hearts, Romance, 20 episodes' }));
    expect(mockRouter.push).toHaveBeenCalledWith(seriesHref(NEW_VIEWER));
  });

  it('cover: a muted trailer of EP 1 hidden from screen readers; static with Reduce Motion or on error', async () => {
    reducedMotion.mockReturnValue(false);
    await renderSeries({ id: RETURNING });
    await loaded();
    const cover = screen.getByTestId('series-cover-video', { includeHiddenElements: true });
    expect(cover).toHaveProp('aria-hidden', true);
    const trailer = mockPlayers[mockPlayers.length - 1];
    expect(trailer).toMatchObject({ muted: true, loop: true });
    expect(String(trailer.source)).toMatch(/\.mp4$/);
    expect(trailer.play).toHaveBeenCalled();

    await act(async () => trailer.emit('statusChange', { status: 'error' }));
    expect(screen.getByTestId('series-cover-static', { includeHiddenElements: true })).toBeTruthy();
  });

  it('Reduce Motion (or not known yet) shows the static cover', async () => {
    reducedMotion.mockReturnValue(null);
    await renderSeries({ id: RETURNING });
    await loaded();
    expect(screen.getByTestId('series-cover-static', { includeHiddenElements: true })).toBeTruthy();
    expect(mockPlayers).toHaveLength(0);
  });
});

describe('SeriesScreen — desktop (page 8)', () => {
  it('top bar with nothing current, breadcrumb Home › title › Episode N, a round Back', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    const nav = screen.getByTestId('app-top-nav');
    for (const tab of within(nav).getAllByRole('tab')) expect(tab).not.toBeSelected();

    const crumbs = screen.getByTestId('genre-breadcrumb');
    await fireEvent.press(within(crumbs).getByRole('link', { name: BRIDE }));
    expect(mockRouter.push).toHaveBeenCalledWith(seriesHref(RETURNING));
    await fireEvent.press(within(crumbs).getByRole('link', { name: 'Home' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    expect(within(crumbs).getByText('Episode 12')).toBeTruthy();

    expect(h1(`Episode 12 – ${BRIDE}`)).toBeTruthy();
    expect(screen.getByText('Now playing EP 12 of 60 · Romance · Hindi · Completed')).toBeTruthy();
    // The genre chip opens its genre.
    await fireEvent.press(within(screen.getByTestId('episode-panel')).getByRole('link', { name: 'Romance' }));
    expect(mockRouter.push).toHaveBeenCalledWith(genreHref('romance'));
    expect(screen.getByRole('button', { name: SERIES_COPY.back })).toBeTruthy();
  });

  it('Like (with its count), Save and Share; the plot clamped with More', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    await fireEvent.press(screen.getByTestId('series-like'));
    expect(useLikesStore.getState().likedIds[RETURNING]).toBe(true);
    expect(screen.getByTestId('series-like')).toHaveProp('aria-pressed', true);
    await fireEvent.press(screen.getByTestId('series-my-list'));
    expect(useSavesStore.getState().savedIds[RETURNING]).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.shareLabel(BRIDE) }));
    expect(share).toHaveBeenCalled();

    expect(screen.getByTestId('series-like')).toHaveTextContent(/\d/);
    expect(screen.getByRole('button', { name: SERIES_COPY.synopsisToggleLabel(false) })).toBeTruthy();
  });

  it('Like and Save names contain their visible text, with the count formatted like the player', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    const like = screen.getByTestId('series-like');
    const visible = String(within(like).getByText(/\d/).props.children);
    expect(visible).toMatch(/^[\d.]+[KMB]?$/);
    expect(visible).not.toMatch(/^\d{4,}$/);
    expect(like).toHaveAccessibleName(new RegExp(visible));
    expect(screen.getByTestId('series-my-list')).toHaveAccessibleName(/Save/);
  });

  it('locked card: EP 13 is locked; the card, Get coins & unlock and Go VIP only show the toast', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    expect(screen.getByLabelText(/^EP 13 is locked\. 60 coins/)).toBeTruthy();

    for (const name of [SERIES_COPY.getCoinsAndUnlock, SERIES_COPY.goVip]) {
      await fireEvent.press(screen.getByRole('button', { name }));
      expect(toastText()).toHaveTextContent(SERIES_COPY.subscriptionSoon);
    }
    await fireEvent.press(screen.getByTestId('locked-card-surface', { includeHiddenElements: true }));
    expect(toastText()).toHaveTextContent(SERIES_COPY.subscriptionSoon);
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.setParams).not.toHaveBeenCalled();
  });

  it('fills the now-playing key; keys change the episode in the URL, locked ones open the Unlock dialog', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    expect(key('Episode 12, now playing')).toBeSelected();
    // Same key look as the Player's Episodes sheet (3.3): filled current, lock on locked keys.
    expect(within(key('Episode 13, locked')).getByTestId('episode-key-lock')).toBeTruthy();
    expect(within(key('Episode 12, now playing')).queryByTestId('episode-key-lock')).toBeNull();
    await fireEvent.press(key('Episode 5'));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '5' });

    await fireEvent.press(key('Episode 13, locked'));
    const dialog = unlockDialog(13);
    await fireEvent.press(within(dialog).getByRole('button', { name: SERIES_COPY.getCoinsAndUnlock }));
    expect(toastText()).toHaveTextContent(SERIES_COPY.subscriptionSoon);
    expect(mockRouter.setParams).toHaveBeenCalledTimes(1);
    await closeDialog();
  });

  it('‹ EP 11 / EP 13 › (locked → Unlock dialog)', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    await fireEvent.press(screen.getByRole('button', { name: PLAYER_COPY.previousEpisodeLabel(11) }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '11' });

    const next = screen.getByRole('button', { name: PLAYER_COPY.nextEpisodeLabel(13, true) });
    await fireEvent.press(next);
    unlockDialog(13);
    expect(mockRouter.setParams).toHaveBeenCalledTimes(1);
  });

  it('?ep= picks the now-playing episode; a locked one falls back to the viewer’s progress', async () => {
    await renderSeries({ id: RETURNING, ep: '5' }, DESKTOP);
    await loaded();
    expect(screen.getByText(/^Now playing EP 5 of 60/)).toBeTruthy();
    expect(key('Episode 5, now playing')).toBeTruthy();
    expect(screen.queryByTestId('previous-episode')).toBeTruthy();
  });

  it('resumes the now-playing episode at the saved second, auto-playing', async () => {
    useWatchProgressStore.getState().save({ seriesId: RETURNING, episodeNumber: 7, positionSeconds: 33, durationSeconds: 60 });
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    expect(screen.getByText(/^Now playing EP 7 of 60/)).toBeTruthy();
    const player = mockPlayers[mockPlayers.length - 1];
    player.duration = 60;
    await act(async () => player.emit('statusChange', { status: 'readyToPlay' }));
    expect(player.seeks.at(-1)).toBe(33);
    // Opening a series auto-plays the episode.
    expect(player.play).toHaveBeenCalled();
    // EP 8–12 stay open: the sample viewer had reached EP 12 (3.2-F).
    expect(key('Episode 12')).toBeTruthy();
  });

  it('saves progress on pause (3.2 §1.2)', async () => {
    await renderSeries({ id: RETURNING, ep: '5' }, DESKTOP);
    await loaded();
    const player = mockPlayers[mockPlayers.length - 1];
    player.duration = 60;
    // Auto-played on open: pausing saves the current position.
    await act(async () => player.emit('timeUpdate', { currentTime: 9 }));
    await fireEvent.press(screen.getAllByRole('button', { name: PLAYER_COPY.pause })[0]);
    await waitFor(() =>
      expect(useWatchProgressStore.getState().records[RETURNING]).toMatchObject({ episodeNumber: 5, positionSeconds: 9 }),
    );
    await act(flushNotifications);
  });

  it('a locked ?ep= is ignored', async () => {
    await renderSeries({ id: RETURNING, ep: '40' }, DESKTOP);
    await loaded();
    expect(screen.getByText(/^Now playing EP 12 of 60/)).toBeTruthy();
  });

  it.each(['999', 'abc', '0'])('an invalid ?ep=%s plays the resume episode and is removed from the URL', async (ep) => {
    await renderSeries({ id: RETURNING, ep }, DESKTOP);
    await loaded();
    expect(screen.getByText(/^Now playing EP 12 of 60/)).toBeTruthy();
    await waitFor(() => expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: undefined }));
  });

  it('a valid ?ep= is left alone in the URL', async () => {
    await renderSeries({ id: RETURNING, ep: '5' }, DESKTOP);
    await loaded();
    expect(mockRouter.setParams).not.toHaveBeenCalled();
  });

  const endDesktopEpisode = () =>
    act(async () => {
      mockPlayers[mockPlayers.length - 1].emit('playToEnd');
      // The end-of-episode save refetches the page (3.2): let it land here.
      await flushNotifications();
      await client.refetchQueries({ type: 'active' });
      await flushNotifications();
    });

  it('end of an open episode: Up next inside the video panel (3.5-C)', async () => {
    await renderSeries({ id: RETURNING, ep: '5' }, DESKTOP);
    await loaded();
    await endDesktopEpisode();
    const panel = within(screen.getByTestId('series-player'));
    expect(panel.getByTestId('up-next-label')).toHaveTextContent('UP NEXT · PLAYING IN 3');
    expect(panel.getByText('EP 6')).toBeTruthy();
    expect(panel.getByRole('button', { name: 'Play episode 6 now' })).toBeTruthy();
    expect(toastText()).toHaveTextContent('Up next: Episode 6, playing in 3 seconds');
    // ‹ EP 4 / EP 6 › and the rest of the page stay.
    expect(screen.getByTestId('next-episode')).toBeTruthy();
    expect(mockRouter.setParams).not.toHaveBeenCalled();
  });

  it('at 0 the next episode plays (URL + play request)', async () => {
    setTick(FAST_TICK);
    await renderSeries({ id: RETURNING, ep: '5' }, DESKTOP);
    await loaded();
    const player = mockPlayers[mockPlayers.length - 1];
    // Auto-played on open; ended without a press: any further play call is the request after Up next.
    expect(player.play).toHaveBeenCalledTimes(1);
    await endDesktopEpisode();
    // 5 s, not the 1 s default: in a full parallel run the 10 ms ticks, the route change and the new
    // player can take longer than 1 s under load (6.2 §10 item 1, 6.3-Q).
    await waitFor(() => expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '6' }), { timeout: UP_NEXT_WAIT_MS });
    expect(mockRouter.setParams).toHaveBeenCalledTimes(1);
    // The next episode is asked to play (its own page auto-plays too).
    await waitFor(() => expect(mockPlayers[mockPlayers.length - 1].play).toHaveBeenCalled(), { timeout: UP_NEXT_WAIT_MS });
  });

  it('Cancel in the panel: stays; EP 6 › still moves on and plays', async () => {
    await renderSeries({ id: RETURNING, ep: '5' }, DESKTOP);
    await loaded();
    await endDesktopEpisode();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel autoplay' }));
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Watch episode 5 again' })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('next-episode'));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '6' });
  });

  it('last episode on desktop: "You finished it" + 3 similar series in the panel, no "Go to series page"', async () => {
    const real = await realFetch({ seriesId: RETURNING });
    const allOpen = { ...real, episodes: real.episodes.map((episode) => ({ ...episode, isLocked: false })) };
    fetchMock.mockResolvedValue(allOpen);
    await renderSeries({ id: RETURNING, ep: '60' }, DESKTOP);
    await loaded();
    await endDesktopEpisode();
    const panel = within(screen.getByTestId('series-player'));
    expect(panel.getByRole('heading', { name: 'You finished it' })).toBeTruthy();
    const links = within(screen.getByTestId('up-next-similar')).getAllByRole('link');
    expect(links).toHaveLength(3);
    expect(panel.queryByRole('link', { name: new RegExp(`^${BRIDE}`) })).toBeNull();
    expect(panel.queryByRole('button', { name: 'Go to series page' })).toBeNull();
    await fireEvent.press(links[0]);
    expect(mockRouter.push).toHaveBeenCalledWith(seriesHref(real.related[0].id));
  });

  it('end of EP 12 with 13 locked: stops and opens the Unlock dialog; the locked card stays', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    await act(async () => {
      mockPlayers[mockPlayers.length - 1].emit('playToEnd');
      await flushNotifications();
      await client.refetchQueries({ type: 'active' });
      await flushNotifications();
    });
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    unlockDialog(13);
    expect(screen.getByTestId('locked-card')).toBeTruthy();
    await closeDialog();
    expect(screen.getAllByRole('button', { name: PLAYER_COPY.play }).length).toBeGreaterThan(0);
  });

  it('keyboard actions: Space plays, → seeks, ↑ previous, ↓ to a locked episode opens the Unlock dialog', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    const player = mockPlayers[mockPlayers.length - 1];
    player.duration = 60;
    // It opened at the sample 0:42 (3.2 resume); start the seek checks from 0.
    player.currentTime = 0;

    await act(async () => latestKeyboardAction()('togglePlay'));
    expect(player.play).toHaveBeenCalled();
    await act(async () => latestKeyboardAction()('seekForward'));
    expect(player.currentTime).toBe(5);
    await act(async () => latestKeyboardAction()('seekBack'));
    expect(player.currentTime).toBe(0);
    await act(async () => latestKeyboardAction()('previousEpisode'));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '11' });
    await act(async () => latestKeyboardAction()('nextEpisode'));
    unlockDialog(13);
    // Shortcuts are off while the dialog is open (Escape closes it, 3.1-I).
    expect(keyboard.mock.calls.at(-1)?.[0]).toBe(false);
  });

  it('has no captions or quality buttons (R19)', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    expect(screen.queryByRole('button', { name: PLAYER_COPY.captionsLabel })).toBeNull();
    expect(screen.queryByRole('button', { name: PLAYER_COPY.qualityLabel })).toBeNull();
  });

  it('lays out to the Home page width, not the narrow column of ordinary pages', async () => {
    const window = Dimensions.get('window');
    const spy = jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, width: 1440, height: 900 });
    try {
      await renderSeries({ id: RETURNING }, DESKTOP);
      await loaded();
      expect(screen.getByTestId('series-desktop-column')).toHaveStyle({ width: 1440 });
    } finally {
      spy.mockRestore();
    }
  });

  it('has no "More like this" on desktop', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    expect(screen.queryByRole('heading', { name: SERIES_COPY.relatedDesktop })).toBeNull();
    expect(screen.queryByTestId('related-series')).toBeNull();
  });

  it('episode panel: breadcrumb, "Episode N – title", and the playing tile marked', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    const panel = within(screen.getByTestId('episode-panel'));
    expect(panel.getAllByRole('heading')[0]).toHaveTextContent(/^Episode \d+ – /);
    expect(panel.getByTestId('genre-breadcrumb')).toBeTruthy();
    expect(panel.getAllByTestId('episode-key-playing', { includeHiddenElements: true })).toHaveLength(1);
  });

  it('shows the VIP button in the top nav', async () => {
    await renderSeries({ id: RETURNING }, DESKTOP);
    await loaded();
    expect(screen.getByRole('button', { name: 'VIP subscriptions' })).toBeTruthy();
  });
});

describe('desktopColumns (episode page)', () => {
  it('a 9:16 player as tall as the window allows, and a 300–400 px panel of 6 columns', () => {
    const columns = desktopColumns(1440, 900);
    expect(columns.playerHeight).toBeLessThanOrEqual(900 - 68 - 32);
    expect(columns.playerHeight).toBeGreaterThan(780);
    expect(Math.abs(columns.playerWidth / columns.playerHeight - 9 / 16)).toBeLessThan(0.01);
    expect(columns.panelWidth).toBe(400);
    expect(columns.keyColumns).toBe(6);
  });

  it('narrows the player (still 9:16) when the centre is thin, keeping square keys of 44 px or more', () => {
    for (const width of [768, 900, 1023]) {
      const { playerWidth, panelWidth, keyColumns } = desktopColumns(width, 1080);
      expect(playerWidth).toBeLessThanOrEqual(width - 48 - panelWidth - 44 - 48);
      expect(panelWidth).toBeGreaterThanOrEqual(300);
      expect((panelWidth - 6 * (keyColumns - 1)) / keyColumns).toBeGreaterThanOrEqual(44);
    }
  });
});
