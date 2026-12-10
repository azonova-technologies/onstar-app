import { useRouter } from 'expo-router';

import { ROUTES } from '@/constants/routes';

/** Close for an overlay panel: back to the page it opened over, or Home on a direct visit. */
export function useCloseOverlay(): () => void {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.navigate(ROUTES.home));
}
