import { renderHook } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { useCloseOverlay } from '@/hooks/use-close-overlay';

const mockRouter = { canGoBack: jest.fn(), back: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

describe('useCloseOverlay', () => {
  beforeEach(() => jest.clearAllMocks());

  it('goes back to the page the overlay opened over', async () => {
    mockRouter.canGoBack.mockReturnValue(true);
    const { result } = await renderHook(() => useCloseOverlay());
    result.current();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it('opened by a direct visit (nothing behind it): goes Home instead of leaving the app', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    const { result } = await renderHook(() => useCloseOverlay());
    result.current();
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('decides when it is called, not when it was created', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    const { result } = await renderHook(() => useCloseOverlay());
    mockRouter.canGoBack.mockReturnValue(true);
    result.current();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});
