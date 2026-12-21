import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { formatPhone, formatRelative, maskEmail, maskPhone, ticketStatusLabel, ticketsHeaderLine } from '../../lib/format';
import { TICKET_LIMIT } from './ticket-api';
import { StatusPill } from './StatusPill';
import { TicketPanel } from './TicketPanel';
import {
  filterTickets,
  otherTicketsFrom,
  parseSearch,
  primaryContact,
  sortTickets,
  statusCounts,
  subjectFor,
  TICKET_FILTERS,
  type Ticket,
  type TicketFilter,
  type TicketStatus,
} from './ticket-rules';
import { useTickets, useUpdateTicket } from './use-tickets';

const FILTER_LABELS: Record<TicketFilter, string> = { all: 'All', new: 'New', open: 'Open', resolved: 'Resolved' };

const GRID = 'grid grid-cols-[170px_1fr_100px_110px] items-center gap-4';

function ContactCell({ ticket }: { ticket: Ticket }) {
  const contact = primaryContact(ticket);
  if (contact.kind === 'phone') return <span className="font-bold">{maskPhone(contact.value)}</span>;
  if (contact.kind === 'email') return <span className="break-all font-bold">{maskEmail(contact.value)}</span>;
  return <span className="text-neutral-500">No contact given</span>;
}

/** #15 for the open filters, plus the matching "nothing here" lines for the other cases. */
function EmptyState({ filter, query, hasAny }: { filter: TicketFilter; query: string; hasAny: boolean }) {
  const search = parseSearch(query);
  if (search.kind === 'invalid') {
    return (
      <div className="py-20 text-center">
        <h2 className="text-lg font-extrabold">Type the full number or email</h2>
        <p className="mt-1 text-sm text-neutral-600">Search matches the whole phone number or email address, never part of one.</p>
      </div>
    );
  }
  if (search.kind !== 'empty') {
    return (
      <div className="py-20 text-center">
        <h2 className="text-lg font-extrabold">No tickets from that {search.kind === 'phone' ? 'number' : 'email'}</h2>
        <p className="mt-1 text-sm text-neutral-600">Tickets are matched on exactly what the user typed.</p>
      </div>
    );
  }
  if (filter === 'resolved') {
    return (
      <div className="py-20 text-center">
        <h2 className="text-lg font-extrabold">Nothing resolved yet</h2>
        <p className="mt-1 text-sm text-neutral-600">Resolved tickets will show up here.</p>
      </div>
    );
  }
  return (
    <div className="py-20 text-center">
      <p aria-hidden="true" className="text-2xl">
        ☑
      </p>
      <h2 className="text-lg font-extrabold">All caught up</h2>
      <p className="mt-1 text-sm text-neutral-600">
        {hasAny || filter === 'all' ? 'No open support tickets right now.' : 'No tickets yet.'}
      </p>
    </div>
  );
}

export function SupportTicketsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const tickets = useTickets();
  const update = useUpdateTicket();
  const [filter, setFilter] = useState<TicketFilter>('all');
  const [query, setQuery] = useState('');
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const now = new Date();

  const all = tickets.data ?? [];
  const counts = statusCounts(all);
  const rows = sortTickets(filterTickets(all, filter, query));
  const selected = id ? all.find((ticket) => ticket.id === id) : undefined;
  const searchInvalid = query.trim() !== '' && parseSearch(query).kind === 'invalid';

  function open(ticket: Ticket) {
    update.reset();
    setSavedMessage(null);
    void navigate(`/support-tickets/${ticket.id}`);
  }

  function save(ticket: Ticket, change: { status?: TicketStatus; internalNote?: string }, message: string) {
    setSavedMessage(null);
    update.mutate({ id: ticket.id, change }, { onSuccess: () => setSavedMessage(message) });
  }

  return (
    <div>
      <div className="mb-4 flex items-baseline gap-3">
        <h1 className="text-3xl font-extrabold">Support tickets</h1>
        {tickets.data ? <p className="text-sm text-neutral-600">{ticketsHeaderLine(counts.all, counts.openTotal)}</p> : null}
      </div>

      {all.length >= TICKET_LIMIT ? (
        <p role="note" className="mb-4 rounded-lg border-2 border-amber-600 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          Showing the latest {TICKET_LIMIT} tickets. Older ones are not listed, so the totals here can be lower than the sidebar badge.
        </p>
      ) : null}

      <p role="note" className="mb-4 rounded-lg border border-neutral-300 bg-neutral-100 px-4 py-2.5 text-sm text-neutral-700">
        Tickets are matched by the phone or email the user gave in <em>Profile → Feedback</em> — exact match only, no linked
        user profile yet.
      </p>

      <div className="mb-4 flex items-center gap-3">
        <div className="flex-1">
          <label htmlFor="ticket-search" className="sr-only">
            Search by phone number or email
          </label>
          <input
            id="ticket-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-invalid={searchInvalid}
            aria-describedby="ticket-search-hint"
            placeholder="Search by full phone number or email, e.g. +91 98100 00210"
            className="w-full rounded-lg border-2 border-line px-3 py-2 text-sm"
          />
          <p id="ticket-search-hint" className="mt-1 text-xs text-neutral-600">
            Exact match: type the whole number or email address.
          </p>
        </div>
        <div role="group" aria-label="Filter by status" className="flex gap-2 self-start">
          {TICKET_FILTERS.map((pill) => (
            <button
              key={pill}
              type="button"
              aria-pressed={filter === pill}
              onClick={() => setFilter(pill)}
              className={`rounded-full border-2 border-line px-4 py-1.5 text-sm font-semibold ${
                filter === pill ? 'bg-accent text-white' : 'hover:bg-neutral-100'
              }`}
            >
              {FILTER_LABELS[pill]}
            </button>
          ))}
        </div>
      </div>

      {tickets.isError ? (
        <div role="alert" className="flex flex-col items-center gap-2 rounded-lg border-2 border-line px-6 py-10 text-center">
          <h2 className="text-lg font-extrabold">Couldn’t load tickets</h2>
          <p className="text-sm text-neutral-600">Check your connection.</p>
          <button type="button" onClick={() => void tickets.refetch()} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
            Try again
          </button>
        </div>
      ) : tickets.isLoading ? (
        <p role="status" className="py-10 text-sm text-neutral-600">
          Loading tickets…
        </p>
      ) : (
        <div className="flex items-start gap-6">
          <div className="min-w-0 flex-1">
            {rows.length === 0 ? (
              <EmptyState filter={filter} query={query} hasAny={all.length > 0} />
            ) : (
              <div role="table" aria-label="Support tickets">
                <div role="row" className={`${GRID} border-b border-neutral-300 px-3 pb-2 text-xs font-semibold tracking-wide text-neutral-500`}>
                  <span role="columnheader">PHONE</span>
                  <span role="columnheader">SUBJECT</span>
                  <span role="columnheader">STATUS</span>
                  <span role="columnheader">UPDATED</span>
                </div>
                {rows.map((ticket) => (
                  <div
                    key={ticket.id}
                    role="row"
                    aria-selected={ticket.id === id}
                    className={`${GRID} border-b border-neutral-200 px-3 py-3 text-sm ${ticket.id === id ? 'bg-neutral-100' : 'hover:bg-neutral-50'}`}
                  >
                    <span role="cell">
                      <button type="button" onClick={() => open(ticket)} aria-label={`Open ticket: ${subjectFor(ticket.message)}`} className="text-left">
                        <ContactCell ticket={ticket} />
                      </button>
                    </span>
                    <span role="cell">{subjectFor(ticket.message)}</span>
                    <span role="cell">
                      <StatusPill status={ticket.status} />
                    </span>
                    <span role="cell" className="text-neutral-600">
                      {formatRelative(ticket.updatedAt, now)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {id && !selected ? (
            <p role="alert" className="w-[380px] shrink-0 rounded-lg border-2 border-line p-4 text-sm">
              That ticket doesn’t exist any more.
            </p>
          ) : null}
          {selected ? (
            <div className="w-[380px] shrink-0">
              <TicketPanel
                key={selected.id}
                ticket={selected}
                otherCount={otherTicketsFrom(all, selected).length}
                busy={update.isPending}
                error={update.isError ? update.error.message : null}
                savedMessage={savedMessage}
                now={now}
                onChangeStatus={(status) => save(selected, { status }, `Status set to ${ticketStatusLabel(status)}.`)}
                onSave={(note, status) =>
                  save(
                    selected,
                    { ...(note !== null ? { internalNote: note } : {}), ...(status !== null ? { status } : {}) },
                    status ? `Marked ${ticketStatusLabel(status).toLowerCase()}.` : 'Note saved.',
                  )
                }
                onShowOthers={() => {
                  const contact = primaryContact(selected);
                  if (contact.kind === 'none') return;
                  setFilter('all');
                  setQuery(contact.kind === 'phone' ? formatPhone(contact.value) : contact.value);
                }}
                onClose={() => void navigate('/support-tickets')}
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
