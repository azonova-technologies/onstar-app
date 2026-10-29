import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchPreferences, profilePreferencesQueryKey } from '@/lib/profile-preferences';
import { profileQueryRetry } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';

/** The signed-in user's saved genres / languages. Idle until a session exists. */
export function useProfilePreferences() {
  const userId = useAuthStore((state) => state.session?.user.id ?? null);
  const client = useQueryClient();

  return useQuery({
    queryKey: profilePreferencesQueryKey(userId ?? ''),
    queryFn: userId ? () => fetchPreferences(userId) : skipToken,
    retry: profileQueryRetry(client),
  });
}
