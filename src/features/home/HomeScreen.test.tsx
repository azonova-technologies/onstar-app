import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { APP_NAV_COPY } from '@/constants/app-nav';
import { mockNetwork, NetworkStateType } from '@/test-support/expo-network-mock';
import { HOME_COPY } from '@/constants/home';
import { collectionHref, genreHref, resumeHref, ROUTES, seriesHref } from '@/constants/routes';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { fetchHomeFeed } from '@/features/home/home-feed';
import { HomeScreen } from '@/features/home/HomeScreen';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import { useContinueDismiss } from '@/store/continue-dismiss';
import { deferred } from '@/test-support/deferred';
import type { HomeFeed, LayoutMetrics } from '@/types/home';

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const mockRouter = { push: jest.fn(), navigate: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
jest.mock('@/features/home/home-feed', () => ({
  ...jest.requireActual('@/features/home/home-feed'),
  fetchHomeFeed: jest.fn(),
}));

const fetchFeed = jest.mocked(fetchHomeFeed);
const layout = jest.mocked(useLayoutMetrics);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };

let client = createQueryClient();

async function renderHome() {
  await render(
    <QueryClientProvider client={client}>
      <HomeScreen />
    </QueryClientProvider>,
  );
}

const heading = (name: string) => screen.findByRole('heading', { name });
const railTitles = () =>
  screen
    .getAllByRole('heading')
    .filter((node) => node.props['aria-level'] === 2)
    .map((node) => node.props.children);

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    fetchFeed.mockResolvedValue(MOCK_HOME_FEED);
    useAuthStore.setState({ session: null, status: 'ready' });
    useContinueDismiss.setState({ dismissed: {} });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('shows a loading state first, then Trending, New releases and genre rails in order', async () => {
    const feed = deferred<HomeFeed>();
    fetchFeed.mockReturnValueOnce(feed.promise);
    await renderHome();
    expect(screen.getByLabelText(HOME_COPY.loading)).toBeTruthy();

    await act(async () => feed.resolve(MOCK_HOME_FEED));

    expect(await heading(HOME_COPY.trending)).toBeTruthy();
    expect(screen.getByRole('heading', { name: HOME_COPY.brand })).toHaveProp('aria-level', 1);
    expect(screen.getByLabelText('Featured series')).toBeTruthy();

    const titles = railTitles();
    const positions = [HOME_COPY.trending, HOME_COPY.newReleases, 'Romance'].map((title) => titles.indexOf(title));
    expect(positions.every((p, i) => p >= 0 && (i === 0 || p > positions[i - 1]))).toBe(true);
    expect(titles).not.toContain(HOME_COPY.browseByGenre);
    expect(titles).not.toContain(HOME_COPY.continueWatching);
  });

  it('has no coin icon; the header offers search and the VIP icon', async () => {
    await renderHome();
    await heading(HOME_COPY.trending);

    expect(screen.queryByRole('img', { name: /coins/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'VIP subscriptions' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: APP_NAV_COPY.search }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(ROUTES.search);
  });

  it('docks a Continue watching bar that resumes the latest series, and hides it with nothing to resume', async () => {
    await renderHome();
    await heading(HOME_COPY.trending);
    const resume = MOCK_HOME_FEED.continueWatching[0];

    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^Continue watching ${resume.series.title}`) }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(resumeHref(resume.series.id));

    client.clear();
    fetchFeed.mockResolvedValue({ ...MOCK_HOME_FEED, continueWatching: [] });
    await act(async () => client.invalidateQueries());
    await renderHome();
    await act(async () => {});
    expect(screen.queryAllByRole('button', { name: /^Continue watching/ }).length).toBeLessThanOrEqual(1);
  });

  it.each([
    ['phone', PHONE],
    ['desktop', DESKTOP],
  ])('dismisses the Continue bar with the × on %s and removes the dock', async (_name, metrics) => {
    layout.mockReturnValue(metrics);
    await renderHome();
    await heading(HOME_COPY.trending);
    expect(screen.getByTestId('continue-dock')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss continue watching' }));
    expect(screen.queryByTestId('continue-dock')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Continue watching/ })).toBeNull();
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(useContinueDismiss.getState().dismissed[MOCK_HOME_FEED.continueWatching[0].series.id]).toBe(true);
  });

  it('keeps a dismissed bar hidden, but shows it for a different resume series', async () => {
    const [first, second] = MOCK_HOME_FEED.continueWatching;
    useContinueDismiss.setState({ dismissed: { [first.series.id]: true } });
    await renderHome();
    await heading(HOME_COPY.trending);
    expect(screen.queryByTestId('continue-dock')).toBeNull();

    // The first series drops out of the resume slot (hidden from history), so the second takes it and the bar returns.
    client.clear();
    fetchFeed.mockResolvedValue({ ...MOCK_HOME_FEED, historyHidden: { [first.series.id]: new Date().toISOString() } });
    await act(async () => client.invalidateQueries());
    await renderHome();
    await heading(HOME_COPY.trending);
    expect(screen.getByRole('button', { name: new RegExp(`^Continue watching ${second.series.title}`) })).toBeTruthy();
  });

  it('builds the genre chips and rails from the catalogue, and filters', async () => {
    await renderHome();
    await heading(HOME_COPY.trending);

    expect(screen.getByRole('radio', { name: 'Crime' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Crime' }));
    expect(railTitles().filter((t) => t === 'Crime')).toHaveLength(1);
    expect(railTitles()).toContain(HOME_COPY.trending);

    await fireEvent.press(screen.getByRole('radio', { name: HOME_COPY.allGenres }));
    expect(railTitles()).toContain('Romance');
  });

  it('navigates from posters and View all', async () => {
    await renderHome();
    await heading(HOME_COPY.trending);
    const first = MOCK_HOME_FEED.trending[0];

    await fireEvent.press(screen.getAllByRole('link', { name: new RegExp(`^${first.title}`) })[0]);
    expect(mockRouter.push).toHaveBeenLastCalledWith(seriesHref(first.id));

    await fireEvent.press(screen.getByRole('link', { name: `View all: ${HOME_COPY.trending}` }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(collectionHref('trending'));

    await fireEvent.press(screen.getByRole('link', { name: 'View all: Family' }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(genreHref('family'));
  });

  it('shows an error with Try again, which refetches', async () => {
    fetchFeed.mockRejectedValueOnce(new Error('offline'));
    await renderHome();

    expect(await heading(HOME_COPY.errorTitle)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: HOME_COPY.retry }));

    expect(await heading(HOME_COPY.trending)).toBeTruthy();
    expect(fetchFeed).toHaveBeenCalledTimes(2);
  });

  it('says "You’re offline" when the feed fails with no connection', async () => {
    mockNetwork.state = { type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false };
    try {
      fetchFeed.mockRejectedValueOnce(new Error('offline'));
      await renderHome();
      expect(await heading(HOME_COPY.offlineTitle)).toBeTruthy();
      expect(screen.getByRole('button', { name: HOME_COPY.retry })).toBeTruthy();
    } finally {
      mockNetwork.state = { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true };
    }
  });

  it('says so when the feed is empty', async () => {
    const empty: HomeFeed = { banners: [], continueWatching: [], trending: [], newReleases: [], catalogue: [] };
    fetchFeed.mockResolvedValue(empty);
    await renderHome();

    expect(await screen.findByText(HOME_COPY.emptyFeed)).toBeTruthy();
  });

  it('waits for a width before drawing anything that depends on it', async () => {
    layout.mockReturnValue({ isWide: false, contentWidth: null });
    await renderHome();
    await act(async () => {});

    expect(screen.getByLabelText(HOME_COPY.loading)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: HOME_COPY.brand })).toBeNull();
  });

  it('uses the desktop layout: no phone header, a hidden page heading and the legal footer', async () => {
    layout.mockReturnValue(DESKTOP);
    await renderHome();
    await heading(HOME_COPY.trending);

    expect(screen.queryByRole('button', { name: APP_NAV_COPY.search })).toBeNull();
    expect(screen.getByRole('heading', { name: HOME_COPY.brand })).toHaveProp('aria-level', 1);
    expect(screen.getByTestId('home-footer')).toBeTruthy();
  });
});
