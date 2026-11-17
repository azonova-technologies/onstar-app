import { render, screen } from '@testing-library/react-native';

import { MOCK_HOME_FEED } from '@/data/mock-home';
import { HeroSlide } from '@/features/home/HeroSlide';
import type { HomeBanner } from '@/types/home';

// The artwork is decorative (aria-hidden), so queries must opt in to hidden elements.
const HIDDEN = { includeHiddenElements: true } as const;
const banner = MOCK_HOME_FEED.banners[0]!;
const withPoster: HomeBanner = { ...banner, series: { ...banner.series, posterUrl: 'https://example.com/poster.jpg' } };

async function renderSlide(isWide: boolean, slide: HomeBanner = withPoster) {
  await render(
    <HeroSlide banner={slide} width={isWide ? 912 : 343} isWide={isWide} onOpenSeries={jest.fn()} onInteractionChange={jest.fn()} />,
  );
}

describe('HeroSlide poster artwork', () => {
  it('phone: the poster fills the featured tile', async () => {
    await renderSlide(false);
    expect(screen.getByTestId('hero-poster', HIDDEN)).toBeTruthy();
  });

  it('wide: the poster covers the right part of the card instead of a small 9:16 tile', async () => {
    await renderSlide(true);
    expect(screen.getByTestId('hero-poster', HIDDEN)).toHaveStyle({ position: 'absolute', right: 0, width: 912 * 0.6 });
    expect(screen.queryByTestId('series-poster-placeholder', HIDDEN)).toBeNull();
  });

  it('without a poster both layouts keep the themed tile', async () => {
    const noPoster = { ...banner, series: { ...banner.series, posterUrl: null } };
    await renderSlide(false, noPoster);
    expect(screen.queryByTestId('hero-poster', HIDDEN)).toBeNull();
    await renderSlide(true, noPoster);
    expect(screen.getByTestId('series-poster-placeholder', HIDDEN)).toBeTruthy();
  });
});
