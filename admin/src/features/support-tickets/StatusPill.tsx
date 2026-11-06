import { ticketStatusLabel } from '../../lib/format';
import type { TicketStatus } from './ticket-rules';

const STYLES: Record<TicketStatus, string> = {
  new: 'bg-red-100 text-red-800',
  open: 'bg-amber-100 text-amber-800',
  resolved: 'bg-green-100 text-green-800',
};

/** New (red), Open (amber), Resolved (green): same pill shape as the episode table. */
export function StatusPill({ status }: { status: TicketStatus }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${STYLES[status]}`}>{ticketStatusLabel(status)}</span>;
}
