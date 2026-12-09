import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ROUTES } from '@/constants/routes';
import { SPLASH_COPY, SPLASH_TIMING } from '@/constants/splash';
import { STORAGE_FLAG_TRUE, STORAGE_KEYS } from '@/constants/storage-keys';
import { SplashScreen } from '@/features/splash/SplashScreen';

// The launch route reads the stored session (6.2-M); here a guest session is stored.
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { getSession: jest.fn(async () => ({ data: { session: { user: { id: 'u1' } } }, error: null })) } },
}));

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

describe('SplashScreen', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.restoreAllMocks();
    mockReplace.mockClear();
    await AsyncStorage.clear();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the app name as a heading and the tagline', async () => {
    await render(<SplashScreen />);
    expect(screen.getByRole('heading', { name: SPLASH_COPY.appName })).toBeTruthy();
    expect(screen.getByText(SPLASH_COPY.tagline)).toBeTruthy();
  });

  it('marks itself busy for assistive tech while loading', async () => {
    await render(<SplashScreen />);
    expect(screen.getByTestId('splash-screen').props['aria-busy']).toBe(true);
  });

  it('holds for the minimum display time, then routes a first launch to onboarding', async () => {
    await render(<SplashScreen />);

    await advance(SPLASH_TIMING.minDisplayMs - 1);
    expect(mockReplace).not.toHaveBeenCalled();

    await advance(1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith(ROUTES.onboarding);
  });

  it('routes a returning user to home', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, STORAGE_FLAG_TRUE);
    await render(<SplashScreen />);

    await advance(SPLASH_TIMING.minDisplayMs);
    expect(mockReplace).toHaveBeenCalledWith(ROUTES.home);
  });

  it('routes to the fallback at the max display time if storage hangs', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockImplementation(() => new Promise<string | null>(() => {}));
    await render(<SplashScreen />);

    await advance(SPLASH_TIMING.maxDisplayMs - 1);
    expect(mockReplace).not.toHaveBeenCalled();

    await advance(1);
    expect(mockReplace).toHaveBeenCalledWith(ROUTES.onboarding);
  });

  it('does not navigate after unmount', async () => {
    const { unmount } = await render(<SplashScreen />);
    await unmount();

    await advance(SPLASH_TIMING.maxDisplayMs);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('shows content fully visible immediately when reduced motion is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(<SplashScreen />);
    await advance(SPLASH_TIMING.reducedFadeMs + 20);

    expect(screen.getByTestId('splash-text')).toHaveStyle({ opacity: 1 });
  });
});
