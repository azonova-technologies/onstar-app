import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { GENRE_COPY } from '@/constants/genre';
import { ROUTES, seriesHref } from '@/constants/routes';
import { fetchGenreSeries, genrePageFrom } from '@/features/genre/genre-catalogue';
import { GenreScreen } from '@/features/genre/GenreScreen';
import { gridColumns } from '@/features/genre/SeriesGridScreen';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { makeCatalogue } from '@/test-utils/series';
import type { LayoutMetrics } from '@/types/home';

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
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
  // Like the real router: merge into the URL params the screen reads on its next render.
  setParams: jest.fn((next: Record<string, string | undefined>) => {
    mockParams = { ...mockParams, ...next };
  }),
};
let mockParams: Record<string, string | undefined> = {};

// Desktop wraps the page in a panel (it has its own tests); here a stand-in with its ×.
jest.mock('@/components/PagePanel', () => {
  const { Pressable, View } = jest.requireActual('react-native');
  return {
    PagePanel: ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
      <View testID="page-panel">
        <Pressable role="button" aria-label="Close panel" onPress={onClose} />
        {children}
      </View>
    ),
  };
});
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
jest.mock('@/features/genre/genre-catalogue', () => ({
  ...jest.requireActual('@/features/genre/genre-catalogue'),
  fetchGenreSeries: jest.fn(),
}));

const layout = jest.mocked(useLayoutMetrics);
const fetchMock = jest.mocked(fetchGenreSeries);
const realFetch = jest.requireActual<typeof import('@/features/genre/genre-catalogue')>(
  '@/features/genre/genre-catalogue',
).fetchGenreSeries;

const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };

let client = createQueryClient();

async function renderGenre(params: Record<string, string | undefined> = { id: 'romance' }) {
  mockParams = params;
  await render(
    <QueryClientProvider client={client}>
      <GenreScreen />
    </QueryClientProvider>,
  );
}

const announcement = () => screen.getByTestId('grid-announcement');
const settle = (text: string | RegExp) => waitFor(() => expect(announcement()).toHaveTextContent(text));
const chip = (name: string) => within(screen.getByTestId('genre-sort')).getByRole('radio', { name });
/** Accessible names of the poster links, in grid order. */
const posterNames = () =>
  screen
    .queryAllByRole('link', { name: /episodes$/ })
    .map((link) => (link.props.accessibilityLabel ?? link.props['aria-label']) as string);

/**
 * The list only draws its first rows in tests (virtualised), so a loaded page is proven by the
 * next "load more" asking for the page after it.
 */
async function expectNextRequestFrom(cursor: string) {
  await waitFor(() => expect(screen.queryByLabelText(GENRE_COPY.loadingMore)).toBeNull());
  await fireEvent(screen.getByTestId('series-grid'), 'onEndReached');
  await waitFor(() =>
    expect(fetchMock).toHaveBeenLastCalledWith({ genreId: 'romance', sort: 'popular', cursor }),
  );
}

/** Re-render after `setParams`, as the real router does. */
async function rerenderWithParams() {
  await screen.rerender(
    <QueryClientProvider client={client}>
      <GenreScreen />
    </QueryClientProvider>,
  );
}

describe('GenreScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    layout.mockReturnValue(PHONE);
    fetchMock.mockImplementation(realFetch);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('shows only a named loading shell before the web page hydrates', async () => {
    layout.mockReturnValue({ isWide: false, contentWidth: null });
    await renderGenre();
    expect(screen.getByLabelText('Loading Romance')).toBeTruthy();
    expect(screen.queryByTestId('series-grid')).toBeNull();
  });

  it('draws the phone header, chips and posters, Popular first', async () => {
    await renderGenre();
    await settle('2 series');

    expect(h1('Romance')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Search' })).toBeTruthy();
    expect(screen.getByTestId('genre-sort')).toHaveProp('role', 'radiogroup');
    expect(screen.getByTestId('genre-sort')).toHaveAccessibleName(GENRE_COPY.sortLabel);
    expect(chip('Popular')).toBeChecked();
    expect(chip('Newest')).not.toBeChecked();
    expect(posterNames()).toEqual(['The CEO’s Secret Bride, 60 episodes', 'Monsoon Hearts, 20 episodes']);
    expect(screen.getByText('60 eps', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('app-top-nav')).toBeNull();
    expect(screen.queryByTestId('genre-breadcrumb')).toBeNull();
  });

  it('puts the sort in the URL in place, and Popular removes it', async () => {
    await renderGenre();
    await settle('2 series');

    await fireEvent.press(chip('Newest'));
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ sort: 'newest' });
    expect(mockRouter.push).not.toHaveBeenCalled();
    await rerenderWithParams();
    await waitFor(() => expect(posterNames()[0]).toBe('Monsoon Hearts, 20 episodes'));
    expect(chip('Newest')).toBeChecked();

    await fireEvent.press(chip('Popular'));
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ sort: undefined });
  });

  it('reads the sort from the URL (refresh / Back)', async () => {
    await renderGenre({ id: 'romance', sort: 'completed' });
    await settle('1 series');
    expect(chip('Completed')).toBeChecked();
    expect(posterNames()).toEqual(['The CEO’s Secret Bride, 60 episodes']);
    expect(fetchMock).toHaveBeenCalledWith({ genreId: 'romance', sort: 'completed', cursor: null });
  });

  it('treats an unknown sort as Popular', async () => {
    await renderGenre({ id: 'romance', sort: 'oldest' });
    await settle('2 series');
    expect(chip('Popular')).toBeChecked();
  });

  it('opens a series from a poster', async () => {
    await renderGenre();
    await settle('2 series');
    await fireEvent.press(screen.getByRole('link', { name: 'Monsoon Hearts, 20 episodes' }));
    expect(mockRouter.push).toHaveBeenCalledWith(seriesHref('monsoon-hearts'));
  });

  it('Back goes back, or Home when opened by URL', async () => {
    await renderGenre();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.back).toHaveBeenCalled();

    mockRouter.canGoBack.mockReturnValue(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home);
  });

  it('opens Search from the search icon', async () => {
    await renderGenre();
    await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
    expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.search);
  });

  it('shows the empty state with a way back to Popular', async () => {
    fetchMock.mockImplementation(async (request) =>
      genrePageFrom(makeCatalogue(5, { genre: 'romance' }).map((s) => ({ ...s, status: 'ongoing' })), request),
    );
    await renderGenre({ id: 'romance', sort: 'completed' });
    await settle(GENRE_COPY.emptyCompleted('Romance'));

    // Once on screen, once in the live region.
    expect(screen.getAllByText(GENRE_COPY.emptyCompleted('Romance'))).toHaveLength(2);
    await fireEvent.press(screen.getByRole('button', { name: GENRE_COPY.showPopular }));
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ sort: undefined });
  });

  it('shows a not-found state with a link to Home for a missing genre', async () => {
    await renderGenre({ id: '' });

    expect(h1(GENRE_COPY.genreNotFound)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: GENRE_COPY.goHome }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
  });

  it('shows the not-found state for an unknown genre that has no series', async () => {
    fetchMock.mockImplementation(async (request) => genrePageFrom([], request));
    await renderGenre({ id: 'zzz' });

    await waitFor(() => expect(h1(GENRE_COPY.genreNotFound)).toBeTruthy());
    expect(screen.queryByText(GENRE_COPY.emptyGenre('Zzz'))).toBeNull();
  });

  it('shows an error with Try again', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await renderGenre();

    expect(await screen.findByRole('alert')).toHaveTextContent(GENRE_COPY.errorBody);
    expect(screen.getByRole('heading', { name: GENRE_COPY.errorTitle('Romance') })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: GENRE_COPY.retry }));
    await settle('2 series');
  });

  describe('paging (70 Romance series)', () => {
    beforeEach(() => {
      const catalogue = makeCatalogue(70, { genre: 'romance' });
      fetchMock.mockImplementation(async (request) => genrePageFrom(catalogue, request));
    });

    it('loads the next 30 near the end', async () => {
      await renderGenre();
      await settle('70 series');
      expect(posterNames()).toHaveLength(30);

      await expectNextRequestFrom('30');
      await expectNextRequestFrom('60');
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('shows a failed later page under the loaded posters, with Try again', async () => {
      await renderGenre();
      await settle('70 series');

      fetchMock.mockRejectedValueOnce(new Error('offline'));
      await fireEvent(screen.getByTestId('series-grid'), 'onEndReached');

      expect(await screen.findByRole('alert')).toHaveTextContent(GENRE_COPY.nextPageError);
      expect(posterNames()).toHaveLength(30);
      await fireEvent.press(screen.getByRole('button', { name: GENRE_COPY.retry }));
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      await expectNextRequestFrom('60');
    });
  });

  describe('desktop', () => {
    it('opens in a panel with ‹ Back and a visible title; × closes it', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderGenre();
      await settle('2 series');

      expect(screen.getByTestId('page-panel')).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Romance' })).toHaveProp('aria-level', 2);
      expect(screen.queryByTestId('genre-breadcrumb')).toBeNull();
      await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
      expect(mockRouter.back).toHaveBeenCalled();
    });

    it('an empty genre offers Browse all series', async () => {
      layout.mockReturnValue(DESKTOP);
      fetchMock.mockImplementation(async (request) => genrePageFrom([], request));
      await renderGenre({ id: 'comedy' });
      await settle(GENRE_COPY.emptyGenre('Comedy'));
      await fireEvent.press(screen.getByRole('button', { name: GENRE_COPY.browseAll }));
      expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.categories);
    });

    it('fits 3 columns on phones and up to 5 on desktop (same as Home rails)', () => {
      expect(gridColumns(343, false)).toBe(3);
      expect(gridColumns(912, true)).toBe(5);
      expect(gridColumns(720, true)).toBe(4); // tablet-width inner row
      expect(gridColumns(300, true)).toBe(3);
      expect(gridColumns(5000, true)).toBe(5);
    });
  });
});
