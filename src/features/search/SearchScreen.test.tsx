import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { genreHref, playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { SEARCH_COPY } from '@/constants/search';
import { GENRES } from '@/constants/taste-picker';
import { MOCK_TRENDING_SEARCHES } from '@/data/mock-search';
import { fetchSearch } from '@/features/search/search-catalogue';
import { SearchScreen } from '@/features/search/SearchScreen';
import { useRecentSearchesStore } from '@/features/search/use-recent-searches';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import type { LayoutMetrics } from '@/types/home';

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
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

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => true,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-layout-metrics', () => ({ ...jest.requireActual('@/hooks/use-layout-metrics'), useLayoutMetrics: jest.fn() }));
// Desktop Search opens over Home; Home itself has its own tests.
jest.mock('@/features/home/HomeScreen', () => ({ HomeScreen: () => null }));
jest.mock('@/features/search/search-catalogue', () => ({
  ...jest.requireActual('@/features/search/search-catalogue'),
  fetchSearch: jest.fn(),
}));

const layout = jest.mocked(useLayoutMetrics);
const fetchSearchMock = jest.mocked(fetchSearch);
const realFetchSearch = jest.requireActual<typeof import('@/features/search/search-catalogue')>(
  '@/features/search/search-catalogue',
).fetchSearch;

const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 960 };

let client = createQueryClient();

async function renderSearch() {
  await render(
    <QueryClientProvider client={client}>
      <SearchScreen />
    </QueryClientProvider>,
  );
}

const field = () => screen.getByTestId('search-input');
const resultLink = (titleStart: string) =>
  screen.getByRole('link', { name: new RegExp(`^${titleStart}`) });

async function typeQuery(query: string) {
  await fireEvent.changeText(field(), query);
  // Results follow after the 300 ms debounce.
  await waitFor(() => expect(screen.getByTestId('search-announcement')).not.toHaveTextContent(''), {
    timeout: 2000,
  });
}

describe('SearchScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockRouter.canGoBack.mockReturnValue(true);
    layout.mockReturnValue(PHONE);
    fetchSearchMock.mockImplementation(realFetchSearch);
    useAuthStore.setState({ session: null, status: 'ready' });
    useRecentSearchesStore.setState({ items: [] });
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('shows only a loading shell until the web page knows its width', async () => {
    layout.mockReturnValue({ isWide: false, contentWidth: null });
    await renderSearch();
    expect(screen.getByLabelText(SEARCH_COPY.searching)).toBeTruthy();
    expect(screen.queryByTestId('search-input')).toBeNull();
  });

  describe('idle (2.3)', () => {
    it('shows the focused field, Cancel, trending searches and every genre', async () => {
      await renderSearch();

      expect(field()).toHaveProp('placeholder', SEARCH_COPY.placeholder);
      expect(field()).toHaveProp('autoFocus', true);
      expect(screen.getByRole('button', { name: SEARCH_COPY.cancel })).toBeTruthy();
      expect(screen.queryByRole('button', { name: SEARCH_COPY.back })).toBeNull();
      expect(screen.getByRole('heading', { name: SEARCH_COPY.heading })).toBeTruthy();

      const trending = await screen.findByTestId('trending-searches');
      for (const query of MOCK_TRENDING_SEARCHES) {
        expect(within(trending).getByRole('button', { name: query })).toBeTruthy();
      }
      const genres = within(screen.getByTestId('browse-genres'));
      expect(genres.getAllByRole('link')).toHaveLength(8);
      for (const name of ['Romance', 'Revenge', 'Family', 'Thriller', 'Fantasy', 'Comedy', 'Crime', 'Historical']) {
        expect(genres.getByRole('link', { name })).toBeTruthy();
      }
      // Gradient tiles with the genre name drawn on them (R25).
      expect(within(screen.getByTestId('browse-genres')).getByText('Romance')).toBeTruthy();
    });

    it('hides Recent until something was searched', async () => {
      await renderSearch();
      expect(screen.queryByTestId('recent-searches')).toBeNull();
    });

    it('runs a recent search at once, removes one chip, and clears them all', async () => {
      useRecentSearchesStore.setState({ items: ['naagin', 'revenge'] });
      await renderSearch();

      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.removeRecentLabel('revenge') }));
      expect(useRecentSearchesStore.getState().items).toEqual(['naagin']);

      await fireEvent.press(within(screen.getByTestId('recent-searches')).getByRole('button', { name: 'naagin' }));
      expect(field()).toHaveProp('value', 'naagin');
      expect(await screen.findByRole('link', { name: /^Naagin’s Promise/ })).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.back }));
      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.clearRecentLabel }));
      expect(useRecentSearchesStore.getState().items).toEqual([]);
      expect(screen.queryByTestId('recent-searches')).toBeNull();
    });

    it('runs a trending search at once and remembers it', async () => {
      await renderSearch();
      await fireEvent.press(await screen.findByRole('button', { name: 'cold case' }));

      expect(await screen.findByRole('link', { name: /^Chennai Cold Case/ })).toBeTruthy();
      expect(useRecentSearchesStore.getState().items).toEqual(['cold case']);
    });

    it('opens the matching genre page from every tile (2.5)', async () => {
      await renderSearch();
      for (const genre of GENRES) {
        await fireEvent.press(screen.getByRole('link', { name: genre.label }));
        expect(mockRouter.push).toHaveBeenLastCalledWith(genreHref(genre.id));
      }
    });

    it('Cancel goes back, or Home when Search was opened by URL', async () => {
      await renderSearch();
      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.cancel }));
      expect(mockRouter.back).toHaveBeenCalledTimes(1);

      mockRouter.canGoBack.mockReturnValue(false);
      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.cancel }));
      expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home);
    });
  });

  describe('results (2.4)', () => {
    it('shows results after the debounce, with the count announced and the query in the URL', async () => {
      await renderSearch();
      await fireEvent.changeText(field(), 'revenge');

      // Before the debounce ends nothing has been searched yet.
      expect(fetchSearchMock).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: SEARCH_COPY.back })).toBeTruthy();
      expect(screen.queryByRole('button', { name: SEARCH_COPY.cancel })).toBeNull();

      await waitFor(() => expect(screen.getByTestId('search-announcement')).toHaveTextContent('3 results'), {
        timeout: 2000,
      });
      expect(screen.getByText('3 results')).toBeTruthy();
      expect(resultLink('Return of the Heiress')).toHaveAccessibleName(
        'Return of the Heiress, 80 eps · Revenge · Hindi. Thrown out on her wedding day, she comes back owning the family company.',
      );
      expect(mockRouter.setParams).toHaveBeenCalledWith({ q: 'revenge' });
      expect(fetchSearchMock).toHaveBeenCalledTimes(1);
    });

    it('starts from the query in the URL', async () => {
      mockParams = { q: 'naagin' };
      await renderSearch();
      expect(field()).toHaveProp('value', 'naagin');
      expect(await screen.findByRole('link', { name: /^Naagin’s Promise/ })).toBeTruthy();
      expect(mockRouter.setParams).not.toHaveBeenCalled();
    });

    it('opens the Series page from a row and the Player at EP 1 from ▶, remembering the query', async () => {
      await renderSearch();
      await typeQuery('avery');

      await fireEvent.press(resultLink('The CEO’s Secret Bride'));
      expect(mockRouter.push).toHaveBeenCalledWith(seriesHref('ceo-secret-bride'));

      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.playLabel('The CEO’s Secret Bride') }));
      expect(mockRouter.push).toHaveBeenCalledWith(playerHref('ceo-secret-bride', 1));
      expect(useRecentSearchesStore.getState().items).toEqual(['avery']);
    });

    it('remembers the current query, not an earlier one, after the list was reused', async () => {
      await renderSearch();
      await typeQuery('revenge');
      await fireEvent.changeText(field(), 'saas');
      await waitFor(() => expect(resultLink('Saas vs Bahu')).toBeTruthy(), { timeout: 2000 });

      await fireEvent.press(resultLink('Saas vs Bahu'));
      expect(useRecentSearchesStore.getState().items).toEqual(['saas']);
    });

    it('saves the search on Enter', async () => {
      await renderSearch();
      await fireEvent.changeText(field(), 'cold case');
      await fireEvent(field(), 'submitEditing');
      expect(useRecentSearchesStore.getState().items).toEqual(['cold case']);
      expect(await screen.findByRole('link', { name: /^Chennai Cold Case/ })).toBeTruthy();
    });

    it('does not save while typing', async () => {
      await renderSearch();
      await typeQuery('revenge');
      expect(useRecentSearchesStore.getState().items).toEqual([]);
    });

    it('shows “No results” with trending searches and genres', async () => {
      await renderSearch();
      await typeQuery('zzqx');

      const empty = screen.getByTestId('search-no-results');
      expect(within(empty).getByRole('heading', { name: SEARCH_COPY.noResults('zzqx') })).toBeTruthy();
      expect(within(empty).getByTestId('trending-searches')).toBeTruthy();
      expect(within(empty).getByTestId('browse-genres')).toBeTruthy();
      expect(screen.getByTestId('search-announcement')).toHaveTextContent(SEARCH_COPY.noResults('zzqx'));
    });

    it('shows “No results” for a punctuation-only query', async () => {
      await renderSearch();
      await typeQuery('!!!');

      const empty = screen.getByTestId('search-no-results');
      expect(within(empty).getByRole('heading', { name: SEARCH_COPY.noResults('!!!') })).toBeTruthy();
      expect(screen.getByTestId('search-announcement')).toHaveTextContent(SEARCH_COPY.noResults('!!!'));
    });

    it('shows an error with Try again', async () => {
      fetchSearchMock.mockRejectedValueOnce(new Error('offline'));
      await renderSearch();
      await fireEvent.changeText(field(), 'revenge');

      expect(await screen.findByText(SEARCH_COPY.errorBody, {}, { timeout: 2000 })).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.retry }));
      expect(await screen.findByRole('link', { name: /^Return of the Heiress/ })).toBeTruthy();
    });

    it('back arrow and × both return to the idle screen', async () => {
      await renderSearch();
      await typeQuery('revenge');

      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.clearQuery }));
      expect(field()).toHaveProp('value', '');
      expect(await screen.findByTestId('browse-genres')).toBeTruthy();
      await waitFor(() => expect(mockRouter.setParams).toHaveBeenLastCalledWith({ q: undefined }));

      await typeQuery('naagin');
      await fireEvent.press(screen.getByRole('button', { name: SEARCH_COPY.back }));
      expect(field()).toHaveProp('value', '');
      expect(screen.getByRole('button', { name: SEARCH_COPY.cancel })).toBeTruthy();
    });

    it('shows the filter chips with the saved language and puts the choice in the URL', async () => {
      await renderSearch();
      await typeQuery('revenge');

      expect(within(screen.getByTestId('search-filters')).getAllByRole('radio')).toHaveLength(4);
      expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'Hindi' })).toBeTruthy();

      await fireEvent.press(screen.getByRole('radio', { name: 'New' }));
      expect(mockRouter.setParams).toHaveBeenCalledWith({ filter: 'new' });

      await fireEvent.press(screen.getByRole('radio', { name: 'All' }));
      expect(mockRouter.setParams).toHaveBeenCalledWith({ filter: undefined });
    });

    it('applies the filter from the URL', async () => {
      mockParams = { q: 'revenge', filter: 'new' };
      await renderSearch();

      expect(await screen.findByRole('link', { name: /^Badla: The Second Wife/ })).toBeTruthy();
      expect(screen.queryByRole('link', { name: /^Return of the Heiress/ })).toBeNull();
      expect(screen.getByRole('radio', { name: 'New' })).toBeChecked();
    });

    it('keeps a language chip that came from the URL', async () => {
      mockParams = { q: 'cold', filter: 'tamil' };
      await renderSearch();

      expect(await screen.findByRole('link', { name: /^Chennai Cold Case/ })).toBeTruthy();
      expect(screen.getByRole('radio', { name: 'Tamil' })).toBeChecked();
      expect(screen.queryByRole('radio', { name: 'Hindi' })).toBeNull();
    });
  });

  describe('desktop', () => {
    it('shows the top bar with no current link: Categories is its own page now', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderSearch();

      expect(screen.getByTestId('app-top-nav')).toBeTruthy();
      expect(screen.getByRole('tab', { name: 'Categories' })).not.toBeSelected();
      expect(screen.getByTestId('search-input')).toBeTruthy();
      expect(within(screen.getByTestId('browse-genres')).getAllByRole('link')).toHaveLength(8);
    });

    it('has no top bar on phones', async () => {
      await renderSearch();
      expect(screen.queryByTestId('app-top-nav')).toBeNull();
    });
  });
});
