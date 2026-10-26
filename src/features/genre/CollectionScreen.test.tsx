import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { GENRE_COPY } from '@/constants/genre';
import { HOME_COPY } from '@/constants/home';
import { ROUTES, seriesHref } from '@/constants/routes';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { CollectionScreen } from '@/features/genre/CollectionScreen';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import type { LayoutMetrics } from '@/types/home';

/** The level-1 heading with this name. */
const h1 = (name: string) => {
  const heading = screen.getByRole('heading', { name });
  expect(heading).toHaveProp('aria-level', 1);
  return heading;
};

const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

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
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));

const layout = jest.mocked(useLayoutMetrics);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };

let client = createQueryClient();

async function renderCollection(id: string) {
  mockParams = { id };
  await render(
    <QueryClientProvider client={client}>
      <CollectionScreen />
    </QueryClientProvider>,
  );
}

const settle = (text: string) =>
  waitFor(() => expect(screen.getByTestId('grid-announcement')).toHaveTextContent(text));

describe('CollectionScreen (See all)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    layout.mockReturnValue(PHONE);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('shows Trending now in rail order with ranks and no sort chips', async () => {
    await renderCollection('trending');
    await settle(GENRE_COPY.seriesCount(MOCK_HOME_FEED.trending.length));

    expect(h1(HOME_COPY.trending)).toBeTruthy();
    expect(screen.queryByTestId('genre-sort')).toBeNull();
    const first = MOCK_HOME_FEED.trending[0];
    await fireEvent.press(screen.getByRole('link', { name: new RegExp(`^${first.title}, Number 1, `) }));
    expect(mockRouter.push).toHaveBeenCalledWith(seriesHref(first.id));
  });

  it('shows Continue watching with progress', async () => {
    await renderCollection('continue-watching');
    await settle(GENRE_COPY.seriesCount(MOCK_HOME_FEED.continueWatching.length));

    expect(h1(HOME_COPY.continueWatching)).toBeTruthy();
    expect(screen.getAllByTestId('series-card-progress', { includeHiddenElements: true }).length).toBeGreaterThan(0);
  });

  it('shows a not-found state for an unknown rail', async () => {
    await renderCollection('nope');
    expect(h1(GENRE_COPY.collectionNotFound)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: GENRE_COPY.goHome }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
  });

  it('on desktop: top bar with Home current and a breadcrumb', async () => {
    layout.mockReturnValue(DESKTOP);
    await renderCollection('new-releases');
    await settle(GENRE_COPY.seriesCount(MOCK_HOME_FEED.newReleases.length));

    expect(within(screen.getByTestId('app-top-nav')).getByRole('tab', { name: 'Home' })).toBeSelected();
    expect(within(screen.getByTestId('genre-breadcrumb')).getByText(HOME_COPY.newReleases)).toBeTruthy();
  });
});
