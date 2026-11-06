import type { Tables } from '../../types/database';

/**
 * Pure rules for the Support tickets screen. A ticket is one `feedback` row (Feature 6.4) as the admin
 * sees it; nothing here touches the network, so every rule is unit-tested.
 */

export type TicketStatus = 'new' | 'open' | 'resolved';
export type TicketFilter = 'all' | TicketStatus;

export const TICKET_STATUSES: readonly TicketStatus[] = ['new', 'open', 'resolved'];
export const TICKET_FILTERS: readonly TicketFilter[] = ['all', 'new', 'open', 'resolved'];
export const NOTE_MAX = 2000;

export type Ticket = {
  id: string;
  status: TicketStatus;
  category: string;
  message: string;
  /** E.164 (`+919810000210`) or null: the consumer app does not collect a phone yet. */
  contactPhone: string | null;
  /** Lowercase address, or '' when the user did not allow contact. */
  contactEmail: string;
  internalNote: string;
  platform: string;
  appVersion: string;
  createdAt: string;
  updatedAt: string;
};

export function isTicketStatus(value: string): value is TicketStatus {
  return (TICKET_STATUSES as readonly string[]).includes(value);
}

export function toTicket(row: Tables<'feedback'>): Ticket | null {
  if (!isTicketStatus(row.status)) return null;
  return {
    id: row.id,
    status: row.status,
    category: row.category,
    message: row.message,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    internalNote: row.internal_note,
    platform: row.platform,
    appVersion: row.app_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---- subject and topic -------------------------------------------------------------------------

const CATEGORY_LABELS: Record<string, string> = {
  bug: 'Bug',
  playback: 'Playback',
  content: 'Content',
  suggestion: 'Suggestion',
  other: 'Other',
};

export function categoryLabel(category: string): string {
  const known = CATEGORY_LABELS[category];
  if (known) return known;
  return category ? category.charAt(0).toUpperCase() + category.slice(1) : 'Other';
}

export const SUBJECT_MAX = 70;

/**
 * Feedback has no subject column, so the subject is the first sentence of the message (up to the first
 * line break or . ! ?), cut to 70 characters with an ellipsis.
 */
export function subjectFor(message: string): string {
  const firstLine = (message.split(/\r?\n/)[0] ?? '').trim();
  const sentence = /^(.*?[.!?])(\s|$)/.exec(firstLine)?.[1] ?? firstLine;
  const trimmed = sentence.replace(/[.]+$/, '').trim();
  if (trimmed === '') return 'No subject';
  const chars = Array.from(trimmed);
  return chars.length > SUBJECT_MAX ? `${chars.slice(0, SUBJECT_MAX - 1).join('').trimEnd()}…` : trimmed;
}

// ---- phone and email: exact matching only --------------------------------------------------------

const E164 = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Turns what an admin types or pastes into the stored form (`+` and digits), or null when it is not a
 * complete number. Spaces, dashes, dots and brackets are ignored. A bare 10-digit number is read as +91
 * (this demo's market). Partial numbers and masked ones ("98XXX XX210") return null: no fuzzy matching.
 */
export function normalizePhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-.()]/g, '');
  if (cleaned === '' || !/^\+?\d+$/.test(cleaned)) return null;
  let candidate: string;
  if (cleaned.startsWith('+')) candidate = cleaned;
  else if (cleaned.startsWith('00')) candidate = `+${cleaned.slice(2)}`;
  else if (/^[6-9]\d{9}$/.test(cleaned)) candidate = `+91${cleaned}`;
  else if (/^0[6-9]\d{9}$/.test(cleaned)) candidate = `+91${cleaned.slice(1)}`;
  else if (/^91[6-9]\d{9}$/.test(cleaned)) candidate = `+${cleaned}`;
  else return null;
  return E164.test(candidate) ? candidate : null;
}

/** Trimmed, lowercase, and a complete address; otherwise null. */
export function normalizeEmail(raw: string): string | null {
  const value = raw.trim().toLowerCase();
  return EMAIL.test(value) ? value : null;
}

export type ParsedSearch =
  | { kind: 'empty' }
  | { kind: 'phone'; value: string }
  | { kind: 'email'; value: string }
  | { kind: 'invalid' };

/** A query with an @ is an email, anything else is a phone number. Incomplete input is `invalid`. */
export function parseSearch(query: string): ParsedSearch {
  if (query.trim() === '') return { kind: 'empty' };
  if (query.includes('@')) {
    const value = normalizeEmail(query);
    return value ? { kind: 'email', value } : { kind: 'invalid' };
  }
  const value = normalizePhone(query);
  return value ? { kind: 'phone', value } : { kind: 'invalid' };
}

/** Equality on the whole normalized value. Never substring, prefix or fuzzy. */
export function matchesSearch(ticket: Ticket, search: ParsedSearch): boolean {
  switch (search.kind) {
    case 'empty':
      return true;
    case 'phone':
      return ticket.contactPhone === search.value;
    case 'email':
      return ticket.contactEmail !== '' && ticket.contactEmail === search.value;
    case 'invalid':
      return false;
  }
}

export function filterTickets(tickets: readonly Ticket[], filter: TicketFilter, query: string): Ticket[] {
  const search = parseSearch(query);
  return tickets.filter((ticket) => (filter === 'all' || ticket.status === filter) && matchesSearch(ticket, search));
}

/** Newest activity first. */
export function sortTickets(tickets: readonly Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

// ---- contact and "other tickets from this sender" -----------------------------------------------

export type Contact = { kind: 'phone' | 'email'; value: string } | { kind: 'none' };

/** The phone when there is one, else the email, else none (the user did not allow contact). */
export function primaryContact(ticket: Pick<Ticket, 'contactPhone' | 'contactEmail'>): Contact {
  if (ticket.contactPhone) return { kind: 'phone', value: ticket.contactPhone };
  if (ticket.contactEmail) return { kind: 'email', value: ticket.contactEmail };
  return { kind: 'none' };
}

/** Other tickets with the same non-empty phone or the same non-empty email (exact), newest first. */
export function otherTicketsFrom(tickets: readonly Ticket[], ticket: Ticket): Ticket[] {
  return sortTickets(
    tickets.filter(
      (other) =>
        other.id !== ticket.id &&
        ((ticket.contactPhone !== null && other.contactPhone === ticket.contactPhone) ||
          (ticket.contactEmail !== '' && other.contactEmail === ticket.contactEmail)),
    ),
  );
}

// ---- counts --------------------------------------------------------------------------------------

export type TicketCounts = Record<TicketFilter, number> & { openTotal: number };

/** New and Open both count as "open" (the nav badge and the "3 open" in the header). */
export function openTicketCount(tickets: readonly Pick<Ticket, 'status'>[]): number {
  return tickets.filter((ticket) => ticket.status === 'new' || ticket.status === 'open').length;
}

export function statusCounts(tickets: readonly Pick<Ticket, 'status'>[]): TicketCounts {
  const count = (status: TicketStatus) => tickets.filter((ticket) => ticket.status === status).length;
  return {
    all: tickets.length,
    new: count('new'),
    open: count('open'),
    resolved: count('resolved'),
    openTotal: openTicketCount(tickets),
  };
}

// ---- status changes and notes -------------------------------------------------------------------

/**
 * New can become Open or Resolved; Open can become Resolved; Resolved can be reopened to Open.
 * Nothing goes back to New (New means "nobody has looked yet").
 */
export function allowedNextStatuses(from: TicketStatus): TicketStatus[] {
  switch (from) {
    case 'new':
      return ['open', 'resolved'];
    case 'open':
      return ['resolved'];
    case 'resolved':
      return ['open'];
  }
}

export function canChangeStatus(from: TicketStatus, to: TicketStatus): boolean {
  return allowedNextStatuses(from).includes(to);
}

/** The primary button: "Mark resolved" until resolved, then "Reopen". */
export function resolveAction(status: TicketStatus): { label: string; to: TicketStatus } {
  return status === 'resolved' ? { label: 'Reopen', to: 'open' } : { label: 'Mark resolved', to: 'resolved' };
}

export function noteError(note: string): string | null {
  return Array.from(note).length > NOTE_MAX ? `Notes can be up to ${NOTE_MAX} characters.` : null;
}

/** The note as stored: trailing whitespace dropped. */
export function normalizeNote(note: string): string {
  return note.trimEnd();
}

export function isNoteDirty(saved: string, draft: string): boolean {
  return normalizeNote(draft) !== normalizeNote(saved);
}

/** The mailto-free Gmail compose link for "Reply by email" (opens in whichever Google account is signed in). */
export function gmailComposeUrl(email: string, subject: string): string {
  const params = new URLSearchParams({ view: 'cm', fs: '1', to: email, su: `Re: ${subject}` });
  return `https://mail.google.com/mail/?${params.toString()}`;
}
