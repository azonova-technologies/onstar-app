import { pickOnboardingPosters } from '@/features/onboarding/onboarding-art';
import { makeSeries } from '@/test-utils/series';

const banner = (id: string, posterUrl: string | null) => ({ id: `banner-${id}`, series: makeSeries({ id, posterUrl }) });

describe('pickOnboardingPosters', () => {
  it('uses featured posters first, in hero order, then the rest of the catalogue', () => {
    const feed = {
      banners: [banner('a', 'https://cdn/a.jpg'), banner('b', 'https://cdn/b.jpg')],
      catalogue: [
        makeSeries({ id: 'b', posterUrl: 'https://cdn/b.jpg' }),
        makeSeries({ id: 'c', posterUrl: 'https://cdn/c.jpg' }),
      ],
    };

    expect(pickOnboardingPosters(feed, 3)).toEqual(['https://cdn/a.jpg', 'https://cdn/b.jpg', 'https://cdn/c.jpg']);
  });

  it('skips series without a poster and repeats when there are fewer posters than slides', () => {
    const feed = { banners: [banner('a', null), banner('b', 'https://cdn/b.jpg')], catalogue: [] };

    expect(pickOnboardingPosters(feed, 3)).toEqual(['https://cdn/b.jpg', 'https://cdn/b.jpg', 'https://cdn/b.jpg']);
  });

  it('leaves every slide on the themed tile while loading or when nothing has a poster', () => {
    expect(pickOnboardingPosters(undefined, 3)).toEqual([null, null, null]);
    expect(pickOnboardingPosters({ banners: [], catalogue: [makeSeries()] }, 2)).toEqual([null, null]);
  });
});
