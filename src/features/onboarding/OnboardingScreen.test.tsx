import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, FlatList } from 'react-native';

import { ONBOARDING_COPY, ONBOARDING_LAYOUT, ONBOARDING_SLIDES } from '@/constants/onboarding';
import { ROUTES } from '@/constants/routes';
import { STORAGE_FLAG_TRUE, STORAGE_KEYS } from '@/constants/storage-keys';
import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

// jest-expo's window is 750 wide, so the column is capped at the max content width.
const SLIDE_WIDTH = ONBOARDING_LAYOUT.maxContentWidth;
const [firstSlide, secondSlide, thirdSlide] = ONBOARDING_SLIDES;

async function renderScreen() {
  await render(<OnboardingScreen />);
  // Let useReducedMotion's promise settle.
  await act(async () => {});
}

describe('OnboardingScreen', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    mockPush.mockClear();
    await AsyncStorage.clear();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });

  it('shows only the first slide to assistive tech on mount', async () => {
    await renderScreen();

    expect(screen.getByRole('heading', { name: firstSlide.headline })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: secondSlide.headline })).toBeNull();
    expect(screen.getByRole('tab', { name: ONBOARDING_COPY.goToSlideLabel(1, 3) })).toBeSelected();
  });

  it('exposes Skip and both CTAs as buttons', async () => {
    await renderScreen();

    for (const label of [ONBOARDING_COPY.skip, ONBOARDING_COPY.getStarted, ONBOARDING_COPY.haveAccount]) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
  });

  it('updates the active slide and dot when the user swipes', async () => {
    await renderScreen();

    await fireEvent.scroll(screen.getByTestId('onboarding-slides'), {
      nativeEvent: { contentOffset: { x: SLIDE_WIDTH * 2, y: 0 } },
    });

    expect(screen.getByRole('heading', { name: thirdSlide.headline })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: firstSlide.headline })).toBeNull();
    expect(screen.getByRole('tab', { name: ONBOARDING_COPY.goToSlideLabel(3, 3) })).toBeSelected();
  });

  it('clamps overscroll to the first slide', async () => {
    await renderScreen();

    await fireEvent.scroll(screen.getByTestId('onboarding-slides'), {
      nativeEvent: { contentOffset: { x: -SLIDE_WIDTH, y: 0 } },
    });

    expect(screen.getByRole('tab', { name: ONBOARDING_COPY.goToSlideLabel(1, 3) })).toBeSelected();
  });

  it('animates to a slide when a dot is pressed', async () => {
    const scrollSpy = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await renderScreen();

    await fireEvent.press(screen.getByRole('tab', { name: ONBOARDING_COPY.goToSlideLabel(2, 3) }));

    expect(scrollSpy).toHaveBeenCalledWith({ offset: SLIDE_WIDTH, animated: true });
    expect(screen.getByRole('heading', { name: secondSlide.headline })).toBeTruthy();
  });

  it('jumps without animation when reduced motion is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const scrollSpy = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await renderScreen();

    await fireEvent.press(screen.getByRole('tab', { name: ONBOARDING_COPY.goToSlideLabel(3, 3) }));

    expect(scrollSpy).toHaveBeenCalledWith({ offset: SLIDE_WIDTH * 2, animated: false });
  });

  it.each([ONBOARDING_COPY.skip, ONBOARDING_COPY.getStarted, ONBOARDING_COPY.haveAccount])(
    '"%s" marks onboarding seen and pushes Sign in',
    async (label) => {
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: label }));

      expect(mockPush).toHaveBeenCalledWith(ROUTES.signIn);
      await waitFor(async () => {
        expect(await AsyncStorage.getItem(STORAGE_KEYS.hasSeenOnboarding)).toBe(STORAGE_FLAG_TRUE);
      });
    },
  );

  it('navigates only once on a double tap', async () => {
    await renderScreen();
    const getStarted = screen.getByRole('button', { name: ONBOARDING_COPY.getStarted });

    await fireEvent.press(getStarted);
    await fireEvent.press(getStarted);

    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('still navigates when saving the flag fails', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('disk full'));
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: ONBOARDING_COPY.skip }));
    await act(async () => {});

    expect(mockPush).toHaveBeenCalledWith(ROUTES.signIn);
  });
});
