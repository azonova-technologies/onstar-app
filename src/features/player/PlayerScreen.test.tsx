import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { PLAYER_COPY, SERIES_COPY } from '@/constants/series';
import { PlayerScreen } from '@/features/player/PlayerScreen';
import { fetchSeriesDetail } from '@/features/series/series-detail';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { episodeVideoUrl } from '@/lib/video-source';
import { mockPlayers, resetMockPlayers } from '@/test-support/expo-video-mock';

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
jest.mock('@/features/series/series-detail', () => ({
  ...jest.requireActual('@/features/series/series-detail'),
  fetchSeriesDetail: jest.fn(),
}));

const fetchMock = jest.mocked(fetchSeriesDetail);
const realFetch = jest.requireActual<typeof import('@/features/series/series-detail')>(
  '@/features/series/series-detail',
).fetchSeriesDetail;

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

describe('PlayerScreen (3.1-J)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock.mockImplementation(realFetch);
    jest.mocked(useLayoutMetrics).mockReturnValue({ isWide: false, contentWidth: 375 });
    resetMockPlayers();
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(flushNotifications);
  });

  it('plays the asked-for episode full screen with Back, play / pause and progress', async () => {
    await renderPlayer({ id: 'ceo-secret-bride', ep: '3' });
    const title = await screen.findByRole('heading', { name: PLAYER_COPY.title('The CEO’s Secret Bride', 3) });
    expect(title).toHaveProp('aria-level', 1);

    const player = mockPlayers[mockPlayers.length - 1];
    expect(player.source).toBe(episodeVideoUrl('ceo-secret-bride', 3));
    expect(player.play).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: PLAYER_COPY.pause })).toBeTruthy();
    expect(screen.getByTestId('player-scrubber')).toBeTruthy();
    // Speed, CC, Auto and full screen are desktop-only (3.2 adds the phone extras).
    expect(screen.queryByTestId('player-speed')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.back }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('without ?ep= it resumes where the viewer left off', async () => {
    await renderPlayer({ id: 'ceo-secret-bride' });
    expect(await screen.findByRole('heading', { name: PLAYER_COPY.title('The CEO’s Secret Bride', 12) })).toBeTruthy();
  });

  it('a locked episode shows the locked card instead of playing', async () => {
    await renderPlayer({ id: 'monsoon-hearts', ep: '9' });
    await waitFor(() => expect(screen.getByLabelText(/^EP 9 is locked/)).toBeTruthy());
    expect(mockPlayers).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.goVip }));
    expect(screen.getByTestId('toast-live-region')).toHaveTextContent(SERIES_COPY.subscriptionSoon);
  });

  it('unknown series: not found with Go to Home', async () => {
    await renderPlayer({ id: 'nope', ep: '1' });
    expect(screen.getByRole('heading', { name: SERIES_COPY.notFound })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Go to Home' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
  });

  it('Back opened by URL goes Home', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    await renderPlayer({ id: 'ceo-secret-bride', ep: '1' });
    await fireEvent.press(await screen.findByRole('button', { name: SERIES_COPY.back }));
    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home);
  });
});
