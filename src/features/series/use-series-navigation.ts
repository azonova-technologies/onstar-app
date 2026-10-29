import { useRouter } from 'expo-router';

import { genreHref, playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { SERIES_PARAMS } from '@/constants/series';

/** Series page and Player actions (3.1-O, P, T). */
export function useSeriesNavigation() {
  const router = useRouter();
  return {
    // Opened directly by URL on web: nothing to go back to, so fall back to Home (2.5 pattern).
    back: () => (router.canGoBack() ? router.back() : router.replace(ROUTES.home)),
    // Player opened by URL: its natural parent is the Series page (3.2 Q2).
    backToSeries: (seriesId: string) => (router.canGoBack() ? router.back() : router.replace(seriesHref(seriesId))),
    goHome: () => router.navigate(ROUTES.home),
    openSearch: () => router.push(ROUTES.search),
    openGenre: (genreId: string) => router.push(genreHref(genreId)),
    // A related poster is a new screen on top, so Back returns to this series.
    openSeries: (seriesId: string) => router.push(seriesHref(seriesId)),
    openPlayer: (seriesId: string, episode: number) => router.push(playerHref(seriesId, episode)),
    // The Player's ⋯ "Autoplay settings" (6.2-C); Back returns to the episode.
    openSettings: () => router.push(ROUTES.settings),
    // Desktop now-playing episode: in the URL, no new Back step.
    setEpisode: (episode: number) => router.setParams({ [SERIES_PARAMS.episode]: String(episode) }),
  };
}

export type SeriesNavigation = ReturnType<typeof useSeriesNavigation>;
