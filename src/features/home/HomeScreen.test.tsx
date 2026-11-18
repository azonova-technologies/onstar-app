import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { APP_NAV_COPY } from '@/constants/app-nav';
import { HOME_COPY, HOME_FOOTER_COPY } from '@/constants/home';
import { collectionHref, genreHref, ROUTES, seriesHref } from '@/constants/routes';
import { GENRES } from '@/constants/taste-picker';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { fetchHomeFeed } from '@/features/home/home-feed';
import { HomeScreen } from '@/features/home/HomeScreen';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import { deferred } from '@/test-support/deferred';
import type { HomeFeed, LayoutMetrics } from '@/types/home';

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const mockRouter = { push: jest.fn(), navigate: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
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
const genreRailTitles = () =>
  screen
    .getAllByRole('heading')
    .map((node) => node.props.children)
    .filter((title) => GENRES.some((genre) => genre.label === title));

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    fetchFeed.mockResolvedValue(MOCK_HOME_FEED);
    useAuthStore.setState({ session: null, status: 'ready' });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('shows a loading indicator first, then the wireframe sections in order', async () => {
    const feed = deferred<HomeFeed>();
    fetchFeed.mockReturnValueOnce(feed.promise);
    await renderHome();
    expect(screen.getByLabelText(HOME_COPY.loading)).toBeTruthy();

    await act(async () => feed.resolve(MOCK_HOME_FEED));

    expect(await heading(HOME_COPY.continueWatching)).toBeTruthy();
    expect(screen.getByRole('heading', { name: HOME_COPY.brand })).toHaveProp('aria-level', 1);
    expect(screen.getByTestId('hero-region')).toBeTruthy();
    expect(screen.getByTestId('genre-filter')).toBeTruthy();

    const titles = screen.getAllByRole('heading').map((node) => node.props.children);
    const order = [HOME_COPY.continueWatching, HOME_COPY.trending, HOME_COPY.newReleases, 'Romance', HOME_COPY.browseByGenre];
    const positions = order.map((title) => titles.indexOf(title));
    expect(positions.every((position, i) => position >= 0 && (i === 0 || position > positions[i - 1]))).toBe(true);
    expect(screen.queryByTestId('home-footer')).toBeNull();
  });

  it('shows every genre rail for a visitor without saved picks', async () => {
    await renderHome();
    await heading(HOME_COPY.continueWatching);

    expect(genreRailTitles()).toEqual(GENRES.map((genre) => genre.label));
  });

  it('filters the genre rails to the picked pill and back to all', async () => {
    await renderHome();
    await heading(HOME_COPY.continueWatching);

    await fireEvent.press(screen.getByRole('radio', { name: 'Crime' }));
    expect(genreRailTitles()).toEqual(['Crime']);
    // Fixed rails stay.
    expect(screen.getByRole('heading', { name: HOME_COPY.trending })).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: HOME_COPY.allGenres }));
    expect(genreRailTitles()).toHaveLength(GENRES.length);
  });

  it('navigates from posters, See all, Browse by genre and search', async () => {
    await renderHome();
    await heading(HOME_COPY.continueWatching);
    const firstTrending = MOCK_HOME_FEED.trending[0];

    await fireEvent.press(screen.getAllByRole('link', { name: new RegExp(`^${firstTrending.title}, Number 1`) })[0]);
    expect(mockRouter.push).toHaveBeenLastCalledWith(seriesHref(firstTrending.id));

    await fireEvent.press(screen.getByRole('link', { name: HOME_COPY.seeAllLabel(HOME_COPY.trending) }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(collectionHref('trending'));

    await fireEvent.press(screen.getByRole('link', { name: HOME_COPY.seeAllLabel('Family') }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(genreHref('family'));

    // Browse by genre (last on the page): every pill opens its own genre page (2.5).
    for (const genre of GENRES) {
      const browseLinks = screen.getAllByRole('link', { name: genre.label });
      await fireEvent.press(browseLinks[browseLinks.length - 1]);
      expect(mockRouter.push).toHaveBeenLastCalledWith(genreHref(genre.id));
    }

    await fireEvent.press(screen.getByRole('button', { name: APP_NAV_COPY.search }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(ROUTES.search);
  });

  it('shows an error with Try again, which refetches', async () => {
    fetchFeed.mockRejectedValueOnce(new Error('offline'));
    await renderHome();

    expect(await heading(HOME_COPY.errorTitle)).toBeTruthy();
    expect(screen.getByRole('alert')).toHaveTextContent(HOME_COPY.errorBody);

    await fireEvent.press(screen.getByRole('button', { name: HOME_COPY.retry }));

    expect(await heading(HOME_COPY.continueWatching)).toBeTruthy();
    expect(fetchFeed).toHaveBeenCalledTimes(2);
  });

  it('says so when the feed is empty', async () => {
    const empty: HomeFeed = { banners: [], continueWatching: [], trending: [], newReleases: [], catalogue: [] };
    fetchFeed.mockResolvedValue(empty);
    await renderHome();

    expect(await screen.findByText(HOME_COPY.emptyFeed)).toBeTruthy();
    expect(screen.queryByTestId('genre-filter')).toBeNull();
  });

  it('waits for a width before drawing anything that depends on it', async () => {
    layout.mockReturnValue({ isWide: false, contentWidth: null });
    await renderHome();
    await act(async () => {});

    expect(screen.getByLabelText(HOME_COPY.loading)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: HOME_COPY.brand })).toBeNull();
  });

  it('uses the desktop layout: no phone header, hidden page heading, footer', async () => {
    layout.mockReturnValue(DESKTOP);
    await renderHome();
    await heading(HOME_COPY.continueWatching);

    expect(screen.queryByRole('button', { name: APP_NAV_COPY.search })).toBeNull();
    expect(screen.getByRole('heading', { name: HOME_COPY.brand })).toHaveProp('aria-level', 1);
    expect(screen.getByTestId('home-footer')).toBeTruthy();
    expect(screen.getByText(HOME_FOOTER_COPY.copyright(new Date().getFullYear()))).toBeTruthy();
  });
});
