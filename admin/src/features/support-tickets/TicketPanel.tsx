import { useEffect, useRef, useState } from 'react';

import {
  formatPhone,
  formatRelative,
  openedLine,
  otherTicketsLine,
  ticketStatusLabel,
} from '../../lib/format';
import { StatusPill } from './StatusPill';
import {
  allowedNextStatuses,
  categoryLabel,
  gmailComposeUrl,
  isNoteDirty,
  noteError,
  normalizeNote,
  primaryContact,
  resolveAction,
  subjectFor,
  type Ticket,
  type TicketStatus,
} from './ticket-rules';

type Props = {
  ticket: Ticket;
  otherCount: number;
  busy: boolean;
  error: string | null;
  savedMessage: string | null;
  now: Date;
  onChangeStatus: (status: TicketStatus) => void;
  /** Saves the note; when `status` is given, saves both in one update (Mark resolved / Reopen). */
  onSave: (note: string | null, status: TicketStatus | null) => void;
  onShowOthers: () => void;
  onClose: () => void;
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Right-hand panel of wireframe p.4: contact, subject, message, status, internal note. */
export function TicketPanel({ ticket, otherCount, busy, error, savedMessage, now, onChangeStatus, onSave, onShowOthers, onClose }: Props) {
  const [note, setNote] = useState(ticket.internalNote);
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const contact = primaryContact(ticket);
  const dirty = isNoteDirty(ticket.internalNote, note);
  const noteProblem = noteError(note);
  const action = resolveAction(ticket.status);
  const subject = subjectFor(ticket.message);

  async function copy() {
    if (contact.kind === 'none') return;
    setCopied((await copyText(contact.value)) ? 'ok' : 'failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 2000);
  }

  return (
    <section aria-label="Ticket details" className="rounded-lg border-2 border-black p-4">
      <div className="mb-1 flex items-start justify-between gap-2">
        <h2 className="text-xl font-extrabold">
          {contact.kind === 'phone' ? formatPhone(contact.value) : contact.kind === 'email' ? contact.value : 'No contact given'}
        </h2>
        <div className="flex items-center gap-2">
          <StatusPill status={ticket.status} />
          <button type="button" onClick={onClose} aria-label="Close ticket panel" className="rounded border border-neutral-400 px-2 text-sm hover:bg-neutral-100">
            ✕
          </button>
        </div>
      </div>

      {contact.kind === 'none' ? (
        <p className="mb-1 text-xs text-neutral-600">The user did not allow contact, so there is no number or email to reply to.</p>
      ) : (
        <p className="mb-1 flex flex-wrap items-center gap-x-2 text-xs">
          <button type="button" onClick={() => void copy()} className="font-semibold underline">
            {contact.kind === 'phone' ? 'Copy number' : 'Copy email'}
          </button>
          {otherCount > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={onShowOthers} className="font-semibold underline">
                {otherTicketsLine(otherCount, contact.kind)}
              </button>
            </>
          ) : null}
          <span role="status" className="text-neutral-600">
            {copied === 'ok' ? 'Copied' : copied === 'failed' ? 'Couldn’t copy. Select the text instead.' : ''}
          </span>
        </p>
      )}
      {ticket.contactPhone && ticket.contactEmail ? (
        <p className="mb-1 text-xs">
          {ticket.contactEmail}
        </p>
      ) : null}
      {ticket.contactEmail ? (
        <p className="mb-1 text-xs">
          <a
            href={gmailComposeUrl(ticket.contactEmail, subject)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
          >
            Reply by email (Gmail)
          </a>
        </p>
      ) : null}
      <p className="mb-4 text-xs text-neutral-600">
        {openedLine(ticket.createdAt)}
        {ticket.platform ? ` · ${ticket.platform}${ticket.appVersion ? ` ${ticket.appVersion}` : ''}` : ''} · updated{' '}
        {formatRelative(ticket.updatedAt, now)}
      </p>

      <p className="text-sm font-bold">Subject</p>
      <p className="mb-1 mt-1 text-sm">{subject}</p>
      <p className="mb-3 text-xs text-neutral-600">Topic: {categoryLabel(ticket.category)}</p>

      <p id="ticket-message-label" className="text-sm font-bold">
        Message
      </p>
      <div
        role="textbox"
        aria-readonly="true"
        aria-labelledby="ticket-message-label"
        tabIndex={0}
        className="mb-3 mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-neutral-400 bg-neutral-50 px-3 py-2 text-sm text-neutral-800"
      >
        {ticket.message}
      </div>

      <label htmlFor="ticket-status" className="block text-sm font-bold">
        Status
      </label>
      <select
        id="ticket-status"
        value={ticket.status}
        disabled={busy}
        onChange={(event) => onChangeStatus(event.target.value as TicketStatus)}
        className="mb-3 mt-1 w-full rounded-lg border-2 border-black bg-white px-3 py-1.5 disabled:opacity-40"
      >
        <option value={ticket.status}>{ticketStatusLabel(ticket.status)}</option>
        {allowedNextStatuses(ticket.status).map((status) => (
          <option key={status} value={status}>
            {ticketStatusLabel(status)}
          </option>
        ))}
      </select>

      <label htmlFor="ticket-note" className="block text-sm font-bold">
        Internal note
      </label>
      <textarea
        id="ticket-note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        aria-invalid={noteProblem !== null}
        aria-describedby="ticket-note-help"
        rows={4}
        placeholder="Not visible to the user — for admin handoff"
        className="mb-1 mt-1 w-full resize-y rounded-lg border-2 border-black px-3 py-2 text-sm"
      />
      <p id="ticket-note-help" className="mb-3 text-xs text-neutral-600">
        {noteProblem ?? 'Only admins can see this note.'}
      </p>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy || !dirty || noteProblem !== null}
          onClick={() => onSave(normalizeNote(note), null)}
          className="flex-1 rounded-lg border-2 border-black px-3 py-2 text-sm font-semibold enabled:hover:bg-neutral-100 disabled:opacity-40"
        >
          Save note
        </button>
        <button
          type="button"
          disabled={busy || noteProblem !== null}
          onClick={() => onSave(dirty ? normalizeNote(note) : null, action.to)}
          className="flex-1 rounded-lg bg-black px-3 py-2 text-sm font-semibold text-white enabled:hover:bg-neutral-800 disabled:opacity-40"
        >
          {action.label}
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-800">
          {error}
        </p>
      ) : (
        <p role="status" className="mt-3 text-sm text-neutral-600">
          {savedMessage ?? ''}
        </p>
      )}
    </section>
  );
}
