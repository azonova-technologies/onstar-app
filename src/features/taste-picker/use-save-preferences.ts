import { useMutation, useQueryClient } from '@tanstack/react-query';

import { savePreferences } from '@/features/taste-picker/save-preferences-action';
import { profilePreferencesQueryKey } from '@/lib/profile-preferences';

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
