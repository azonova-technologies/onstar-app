import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { fetchProfileSettings, profileSettingsQueryKey } from '@/features/settings/settings-actions';
import { useSettingsStore } from '@/features/settings/settings-store';
import { profileQueryRetry } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';

/** The profile's settings. Idle without a session; retried once (6.2-P). */
export function useProfileSettings() {
  const userId = useAuthStore((state) => state.session?.user.id ?? null);
  const client = useQueryClient();
  return useQuery({
    queryKey: profileSettingsQueryKey(userId ?? ''),
    queryFn: userId ? () => fetchProfileSettings(userId) : skipToken,
    retry: profileQueryRetry(client),
  });
}

/**
 * Copies the profile's settings into the device store whenever they're read (root layout), so the
 * Player follows the account on a new device too. A field being saved right now is left alone; a
 * failed read changes nothing (6.2-P).
 */
export function useSettingsSync(): void {
  const { data } = useProfileSettings();
  useEffect(() => {
    if (data) useSettingsStore.getState().applyRemote(data);
  }, [data]);
}
