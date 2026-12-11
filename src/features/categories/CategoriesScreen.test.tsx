import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { CATEGORIES_COPY } from '@/constants/categories';
import { GENRES } from '@/constants/taste-picker';
import { CategoriesScreen, genreColumnsFor } from '@/features/categories/CategoriesScreen';
import { fetchAllSeries } from '@/features/genre/genre-catalogue';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { makeSeries } from '@/test-utils/series';

const mockRouter = { push: jest.fn(), navigate: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/hooks/use-layout-metrics', () => ({ ...jest.requireActual('@/hooks/use-layout-metrics'), useLayoutMetrics: jest.fn() }));
jest.mock('@/features/home/HomeScreen', () => ({ HomeScreen: () => null }));
// The top bar has its own tests; here it only has to be there.
jest.mock('@/components/AppTopNav', () => {
  const { View } = jest.requireActual('react-native');
  return { AppTopNav: () => <View testID="app-top-nav" /> };
});
jest.mock('@/features/genre/genre-catalogue', () => ({
  ...jest.requireActual('@/features/genre/genre-catalogue'),
  fetchAllSeries: jest.fn(),
}));

const layout = jest.mocked(useLayoutMetrics);
const { allSeriesPageFrom } = jest.requireActual<typeof import('@/features/genre/genre-catalogue')>('@/features/genre/genre-catalogue');
const CATALOGUE = [
  makeSeries({ id: 'thriller-1', title: 'Night Shift', genre: 'thriller', likeCount: 30 }),
  makeSeries({ id: 'romance-1', title: 'Rose Letters', genre: 'romance', likeCount: 10 }),
];

let client = createQueryClient();
function wrap(children: ReactNode) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  // No retry or garbage-collection timers left running after a test.
  client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  jest.mocked(fetchAllSeries).mockImplementation(async (cursor) => allSeriesPageFrom(CATALOGUE, cursor));
});

afterEach(async () => {
  // TanStack batches observer updates on a 0 ms timer; let it fire before teardown.
  await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));
  client.clear();
});

describe('CategoriesScreen', () => {
  it('desktop: a panel over Home with Browse genres on top, then every series, and no trending searches', async () => {
    layout.mockReturnValue({ isWide: true, contentWidth: 1280 });
    await render(wrap(<CategoriesScreen />));

    expect(screen.getByTestId('app-top-nav')).toBeTruthy();
    expect(screen.getByTestId('overlay-panel')).toHaveProp('aria-label', CATEGORIES_COPY.title);
    expect(within(screen.getByTestId('browse-genres')).getAllByRole('link')).toHaveLength(GENRES.length);
    expect(screen.getByRole('heading', { name: CATEGORIES_COPY.allSeries })).toHaveProp('aria-level', 2);
    expect(screen.queryByTestId('trending-searches')).toBeNull();
    await waitFor(() => expect(screen.getByRole('link', { name: /Night Shift/ })).toBeTruthy());
    expect(screen.getByRole('link', { name: /Rose Letters/ })).toBeTruthy();
  });

  it('phone: the grid as a page of its own, no panel', async () => {
    layout.mockReturnValue({ isWide: false, contentWidth: 390 });
    await render(wrap(<CategoriesScreen />));
    expect(screen.queryByTestId('overlay-panel')).toBeNull();
    expect(screen.getByTestId('browse-genres')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('link', { name: /Night Shift/ })).toBeTruthy());
  });
});

describe('genreColumnsFor', () => {
  it('puts every genre on one row when they fit, never fewer than 4 columns', () => {
    expect(genreColumnsFor(1232)).toBe(GENRES.length);
    expect(genreColumnsFor(300)).toBe(4);
  });
});
