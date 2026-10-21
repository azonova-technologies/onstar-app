import { skipToken, useQuery } from '@tanstack/react-query';

import { fetchPreferences, profilePreferencesQueryKey } from '@/lib/profile-preferences';
import { useAuthStore } from '@/store/auth';

/** The signed-in user's saved genres / languages. Idle until a session exists. */
export function useProfilePreferences() {
  const userId = useAuthStore((state) => state.session?.user.id ?? null);

  return useQuery({
    queryKey: profilePreferencesQueryKey(userId ?? ''),
    queryFn: userId ? () => fetchPreferences(userId) : skipToken,
  });
}
