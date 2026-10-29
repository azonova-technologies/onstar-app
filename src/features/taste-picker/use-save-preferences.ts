import { useMutation, useQueryClient } from '@tanstack/react-query';

import { saveLanguagePreferences, savePreferences } from '@/features/taste-picker/save-preferences-action';
import { profilePreferencesQueryKey } from '@/lib/profile-preferences';
import type { TastePreferences } from '@/types/taste-picker';

export function useSavePreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: savePreferences,
    // Seed the read cache so Home renders the picked rails without a refetch.
    onSuccess: ({ userId, preferences }) => {
      queryClient.setQueryData(profilePreferencesQueryKey(userId), preferences);
    },
  });
}

/** Languages only (6.2-H): updates the cached picks, or refetches them when none were read. */
export function useSaveLanguages() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: saveLanguagePreferences,
    onSuccess: ({ userId, languages }) => {
      const key = profilePreferencesQueryKey(userId);
      const cached = queryClient.getQueryData<TastePreferences>(key);
      if (cached) queryClient.setQueryData<TastePreferences>(key, { ...cached, languages });
      else void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
