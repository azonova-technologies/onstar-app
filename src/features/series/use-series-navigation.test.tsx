import { renderHook } from '@testing-library/react-native';

import { genreHref, playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { useSeriesNavigation } from '@/features/series/use-series-navigation';

const mockRouter = {
  canGoBack: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  navigate: jest.fn(),
  push: jest.fn(),
  setParams: jest.fn(),
};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const setup = async () => (await renderHook(() => useSeriesNavigation())).result.current;

describe('useSeriesNavigation', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('back', () => {
    it('goes back when there is somewhere to go', async () => {
      mockRouter.canGoBack.mockReturnValue(true);
      (await setup()).back();
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it('opened by URL (nothing to go back to): replaces with Home, so Back never leaves the app', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      (await setup()).back();
      expect(mockRouter.back).not.toHaveBeenCalled();
      expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home);
    });
  });

  describe('backToSeries (Player opened by URL)', () => {
    it('goes back when it can', async () => {
      mockRouter.canGoBack.mockReturnValue(true);
      (await setup()).backToSeries('abc');
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
    });

    it('otherwise replaces with that Series page, not Home', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      (await setup()).backToSeries('abc');
      expect(mockRouter.replace).toHaveBeenCalledWith(seriesHref('abc'));
    });
  });

  it('goHome navigates (does not stack a new screen)', async () => {
    (await setup()).goHome();
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('pushes Search, a genre, a related series and the Player (so Back returns here)', async () => {
    const navigation = await setup();
    navigation.openSearch();
    navigation.openGenre('romance');
    navigation.openSeries('other');
    navigation.openPlayer('abc', 12);
    navigation.openSettings();
    expect(mockRouter.push.mock.calls).toEqual([
      [ROUTES.search],
      [genreHref('romance')],
      [seriesHref('other')],
      [playerHref('abc', 12)],
      [ROUTES.settings],
    ]);
  });

  it('the Player href carries the episode as the ep param', () => {
    expect(playerHref('abc', 12)).toEqual({ pathname: '/player/[id]', params: { id: 'abc', ep: '12' } });
  });

  it('setEpisode writes ?ep= in place (no new Back step), as a string', async () => {
    (await setup()).setEpisode(13);
    expect(mockRouter.setParams).toHaveBeenCalledWith({ ep: '13' });
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
