import { supabase } from '../../lib/supabase';
import { toTicket, type Ticket, type TicketStatus } from './ticket-rules';

/** Plain Supabase calls for tickets (the `feedback` table). RLS (`is_admin()`) is the only gate. */

/** More than any demo will have; the list is filtered in the browser. */
export const TICKET_LIMIT = 500;

export async function fetchTickets(): Promise<Ticket[]> {
  const { data, error } = await supabase
    .from('feedback')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(TICKET_LIMIT);
  if (error) throw new Error(error.message);
  return (data ?? []).map(toTicket).filter((ticket): ticket is Ticket => ticket !== null);
}

export type TicketChange = { status?: TicketStatus; internalNote?: string };

/** Admins may change only `status` and `internal_note` (column grants); the message is never editable. */
export async function updateTicket(id: string, change: TicketChange): Promise<void> {
  const fields: { status?: TicketStatus; internal_note?: string } = {};
  if (change.status !== undefined) fields.status = change.status;
  if (change.internalNote !== undefined) fields.internal_note = change.internalNote;
  const { data, error } = await supabase.from('feedback').update(fields).eq('id', id).select('id');
  if (error) throw new Error(error.message);
  // RLS hides rows from non-admins by matching none, so "no error" alone does not prove it saved.
  if (!data || data.length === 0) throw new Error('The ticket could not be saved. It may have been removed, or you may not be an admin.');
}
