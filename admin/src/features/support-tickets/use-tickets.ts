import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { OPEN_FEEDBACK_COUNT_KEY } from '../../components/layout/use-open-feedback-count';
import { fetchTickets, updateTicket, type TicketChange } from './ticket-api';
import type { Ticket } from './ticket-rules';

export const TICKETS_KEY = ['admin-tickets'] as const;

/** Same staleness as the other admin lists: fresh for 30 s, refetched on window focus. */
export function useTickets() {
  return useQuery({
    queryKey: TICKETS_KEY,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    queryFn: (): Promise<Ticket[]> => fetchTickets(),
  });
}

/** Saves a status and/or note, then refreshes the list and the sidebar badge. */
export function useUpdateTicket() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: TicketChange }) => updateTicket(id, change),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: TICKETS_KEY }),
        client.invalidateQueries({ queryKey: OPEN_FEEDBACK_COUNT_KEY }),
      ]);
    },
  });
}
