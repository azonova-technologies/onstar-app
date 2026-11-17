import { render, screen } from '@testing-library/react-native';

import { ONBOARDING_SLIDES } from '@/constants/onboarding';
import { OnboardingSlide } from '@/features/onboarding/OnboardingSlide';

const [slide] = ONBOARDING_SLIDES;

describe('OnboardingSlide', () => {
  it('renders the headline as a heading and the supporting line', async () => {
    await render(<OnboardingSlide slide={slide} width={375} height={600} isActive />);

    expect(screen.getByRole('heading', { name: slide.headline })).toBeTruthy();
    expect(screen.getByText(slide.supportingLine)).toBeTruthy();
  });

  it('keeps the key art decorative', async () => {
    await render(<OnboardingSlide slide={slide} width={375} height={600} isActive />);

    expect(screen.queryByTestId(`onboarding-art-${slide.id}`)).toBeNull();
    expect(screen.getByTestId(`onboarding-art-${slide.id}`, { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows the series poster in the art slot when one is given', async () => {
    await render(<OnboardingSlide slide={slide} width={375} height={600} isActive posterUrl="https://cdn/a.jpg" />);

    expect(screen.getByTestId(`onboarding-poster-${slide.id}`, { includeHiddenElements: true })).toBeTruthy();
  });

  it('keeps the themed tile without a poster', async () => {
    await render(<OnboardingSlide slide={slide} width={375} height={600} isActive />);

    expect(screen.queryByTestId(`onboarding-poster-${slide.id}`, { includeHiddenElements: true })).toBeNull();
  });

  it('hides an inactive slide from assistive tech', async () => {
    await render(<OnboardingSlide slide={slide} width={375} height={600} isActive={false} />);

    expect(screen.queryByRole('heading', { name: slide.headline })).toBeNull();
  });
});
