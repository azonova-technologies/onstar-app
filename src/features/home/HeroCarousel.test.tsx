import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { HERO_CAROUSEL, HOME_COPY } from '@/constants/home';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { HeroCarousel } from '@/features/home/HeroCarousel';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

jest.mock('@/hooks/use-reduced-motion', () => ({ useReducedMotion: jest.fn() }));

const reducedMotion = jest.mocked(useReducedMotion);
const banners = MOCK_HOME_FEED.banners;
const dot = (slideNumber: number) =>
  screen.getByRole('tab', { name: HOME_COPY.goToSlideLabel(slideNumber, banners.length) });

async function renderCarousel(onOpenSeries = jest.fn()) {
  await render(<HeroCarousel banners={banners} width={343} isWide={false} onOpenSeries={onOpenSeries} />);
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('HeroCarousel', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    reducedMotion.mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders a named region with one dot per banner, first selected', async () => {
    await renderCarousel();

    expect(screen.getByTestId('hero-region')).toHaveProp('aria-label', HOME_COPY.heroRegionLabel);
    expect(screen.getAllByRole('tab')).toHaveLength(banners.length);
    expect(dot(1)).toBeSelected();
  });

  it('advances every 5 seconds and wraps around', async () => {
    await renderCarousel();

    await advance(HERO_CAROUSEL.autoAdvanceMs);
    expect(dot(2)).toBeSelected();

    // One interval per step: each timer is scheduled after the previous slide renders.
    for (let step = 1; step < banners.length; step += 1) await advance(HERO_CAROUSEL.autoAdvanceMs);
    expect(dot(1)).toBeSelected();
  });

  it('does not rotate when reduced motion is on or still unknown', async () => {
    reducedMotion.mockReturnValue(true);
    await renderCarousel();
    await advance(HERO_CAROUSEL.autoAdvanceMs * 2);
    expect(dot(1)).toBeSelected();

    reducedMotion.mockReturnValue(null);
    await renderCarousel();
    await advance(HERO_CAROUSEL.autoAdvanceMs * 2);
    expect(dot(1)).toBeSelected();
  });

  it('stops rotating for good once a dot is picked', async () => {
    await renderCarousel();

    await fireEvent.press(dot(3));
    expect(dot(3)).toBeSelected();

    await advance(HERO_CAROUSEL.autoAdvanceMs * 3);
    expect(dot(3)).toBeSelected();
  });

  it('pauses while a slide has focus and resumes on blur', async () => {
    await renderCarousel();
    const firstSlide = screen.getAllByRole('link')[0];

    await fireEvent(firstSlide, 'focus');
    await advance(HERO_CAROUSEL.autoAdvanceMs * 2);
    expect(dot(1)).toBeSelected();

    await fireEvent(firstSlide, 'blur');
    await advance(HERO_CAROUSEL.autoAdvanceMs);
    expect(dot(2)).toBeSelected();
  });

  it('opens the series when a slide is pressed', async () => {
    const onOpenSeries = jest.fn();
    await renderCarousel(onOpenSeries);

    await fireEvent.press(screen.getAllByRole('link')[0]);

    expect(onOpenSeries).toHaveBeenCalledWith(banners[0].series.id);
  });

  it('shows the desktop slide with Play and a coming-soon My List', async () => {
    const onOpenSeries = jest.fn();
    await render(<HeroCarousel banners={banners} width={900} isWide onOpenSeries={onOpenSeries} />);
    const first = banners[0].series;

    expect(screen.getByRole('heading', { name: first.title })).toBeTruthy();
    expect(screen.getByText(first.hook)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: `${HOME_COPY.playFirstEpisode}: ${first.title}` }));
    expect(onOpenSeries).toHaveBeenCalledWith(first.id);
    expect(screen.getAllByRole('button', { name: `${HOME_COPY.myList}, coming soon` }).length).toBeGreaterThan(0);
  });

  it('renders nothing without banners', async () => {
    await render(<HeroCarousel banners={[]} width={343} isWide={false} onOpenSeries={jest.fn()} />);

    expect(screen.queryByTestId('hero-region')).toBeNull();
  });
});
