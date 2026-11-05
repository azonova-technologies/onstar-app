import { useQuery } from '@tanstack/react-query';

import { supabase } from '../../lib/supabase';

/** Asks the database (`is_admin()`), so the allowlist is enforced by the same rule as RLS. */
export function useIsAdmin(userId: string | undefined) {
  return useQuery({
    queryKey: ['is-admin', userId],
    enabled: userId !== undefined,
    staleTime: 60_000,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc('is_admin');
      if (error) throw new Error(error.message);
      return data;
    },
  });
}
