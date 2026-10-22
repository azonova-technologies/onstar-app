import { useQuery } from '@tanstack/react-query';

import { HOME_FEED_QUERY_KEY } from '@/constants/home';
import { fetchHomeFeed } from '@/features/home/home-feed';

/** Banners, fixed rails and the genre catalogue. Loading / error / retry come from TanStack. */
export function useHomeFeed() {
  return useQuery({ queryKey: HOME_FEED_QUERY_KEY, queryFn: fetchHomeFeed });
}
