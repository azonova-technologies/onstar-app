import { useInfiniteQuery } from '@tanstack/react-query';

import { fetchForYouFeed, forYouFeedQueryKey, NO_PREFERENCES } from '@/features/for-you/for-you-feed';
import { useProfilePreferences } from '@/hooks/use-profile-preferences';
import { useAuthStore } from '@/store/auth';
import type { FeedPreferences, ForYouPage } from '@/types/for-you';

/**
 * The For You feed, one page at a time. Waits for the session and saved picks so the first
 * card is already in the right order; no session, no picks or a failed read → unfiltered feed.
 */
export function useForYouFeed() {
  const isRestoringSession = useAuthStore((state) => state.status === 'restoring');
  const saved = useProfilePreferences();
  const preferences: FeedPreferences = saved.data
    ? { genres: saved.data.genres, languages: saved.data.languages }
    : NO_PREFERENCES;

  return useInfiniteQuery({
    queryKey: forYouFeedQueryKey(preferences),
    queryFn: ({ pageParam }) => fetchForYouFeed({ cursor: pageParam, preferences }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: ForYouPage) => lastPage.nextCursor,
    enabled: !isRestoringSession && !saved.isLoading,
  });
}
