import { fireEvent, render, screen } from '@testing-library/react-native';

import { ONBOARDING_SLIDES } from '@/constants/onboarding';
import { OnboardingSlide, posterFraming } from '@/features/onboarding/OnboardingSlide';

const [slide] = ONBOARDING_SLIDES;

const hidden = { includeHiddenElements: true };
const layoutArt = (width: number, height: number) =>
  fireEvent(screen.getByTestId(`onboarding-art-${slide.id}`, hidden), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  });

describe('posterFraming', () => {
  it('fills a tall slot (phones) and frames a slot wider than it is tall (short desktop windows)', () => {
    expect(posterFraming(327, 428)).toBe('fill');
    expect(posterFraming(400, 400)).toBe('fill');
    expect(posterFraming(432, 216)).toBe('framed');
  });

  it('fills while the slot is not measured yet', () => {
    expect(posterFraming(0, 0)).toBe('fill');
    expect(posterFraming(432, 0)).toBe('fill');
  });
});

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

  it('fills a tall art slot with the poster edge to edge', async () => {
    await render(<OnboardingSlide slide={slide} width={375} height={600} isActive posterUrl="https://cdn/a.jpg" />);
    await layoutArt(327, 428);

    expect(screen.getByTestId(`onboarding-poster-${slide.id}`, hidden)).toBeTruthy();
    expect(screen.queryByTestId(`onboarding-poster-backdrop-${slide.id}`, hidden)).toBeNull();
  });

  it('shows the whole poster over a blurred backdrop in a wide, short art slot', async () => {
    await render(<OnboardingSlide slide={slide} width={480} height={300} isActive posterUrl="https://cdn/a.jpg" />);
    await layoutArt(432, 216);

    expect(screen.getByTestId(`onboarding-poster-${slide.id}`, hidden)).toBeTruthy();
    expect(screen.getByTestId(`onboarding-poster-backdrop-${slide.id}`, hidden)).toBeTruthy();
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
