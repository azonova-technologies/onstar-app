import { useRouter } from 'expo-router';

import { ROUTES, seriesHref } from '@/constants/routes';

/** Shared by the Genre and See all pages (decision L). */
export function useGridNavigation() {
  const router = useRouter();
  return {
    openSeries: (seriesId: string) => router.push(seriesHref(seriesId)),
    // Opened directly by URL on web: nothing to go back to, so fall back to Home (as Search's Cancel).
    back: () => (router.canGoBack() ? router.back() : router.replace(ROUTES.home)),
    openSearch: () => router.push(ROUTES.search),
    goHome: () => router.navigate(ROUTES.home),
  };
}
