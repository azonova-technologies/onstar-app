import { useQuery } from '@tanstack/react-query';

import { supabase } from '../../lib/supabase';

/** Live count of feedback rows that are still new or open (the Support tickets badge). */
export function useOpenFeedbackCount() {
  return useQuery({
    queryKey: ['feedback-open-count'],
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from('feedback')
        .select('id', { count: 'exact', head: true })
        .in('status', ['new', 'open']);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  });
}
