import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchProfileDetails, profileDetailsQueryKey } from '@/features/edit-profile/profile-details-actions';
import { profileQueryRetry } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';

/**
 * The viewer's saved name, receipts email and photo (6.3-E). One query for Profile, Edit profile
 * and the desktop top-bar avatar. Idle for guests (6.3-G) and without a session; retried once.
 */
export function useProfileDetails() {
  const userId = useAuthStore((state) =>
    state.session && !state.session.user.is_anonymous ? state.session.user.id : null,
  );
  const client = useQueryClient();
  return useQuery({
    queryKey: profileDetailsQueryKey(userId ?? ''),
    queryFn: userId ? () => fetchProfileDetails(userId) : skipToken,
    retry: profileQueryRetry(client),
  });
}
