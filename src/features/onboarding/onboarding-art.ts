import type { HomeBanner, Series } from '@/types/home';

type ArtSource = {
  banners: readonly HomeBanner[];
  catalogue: readonly Series[];
};

/**
 * Key art for the onboarding slides (1.2): the posters uploaded in the admin series editor, Home's
 * featured series first (in hero order), then the rest of the published catalogue. One poster per
 * slide, each slide a different series while there are enough; cycles when there are fewer
 * posters than slides. `null` for a slide when nothing has a poster yet (the themed tile shows).
 */
export function pickOnboardingPosters(source: ArtSource | undefined, slideCount: number): (string | null)[] {
  const urls: string[] = [];
  const add = (url: string | null | undefined) => {
    if (url && !urls.includes(url)) urls.push(url);
  };
  source?.banners.forEach((banner) => add(banner.series.posterUrl));
  source?.catalogue.forEach((series) => add(series.posterUrl));

  return Array.from({ length: slideCount }, (_, index) => (urls.length > 0 ? urls[index % urls.length] : null));
}
