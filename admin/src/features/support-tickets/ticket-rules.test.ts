import { describe, expect, it } from 'vitest';

import type { Tables } from '../../types/database';
import {
  allowedNextStatuses,
  canChangeStatus,
  categoryLabel,
  filterTickets,
  gmailComposeUrl,
  isNoteDirty,
  matchesSearch,
  noteError,
  normalizeEmail,
  normalizeNote,
  normalizePhone,
  openTicketCount,
  otherTicketsFrom,
  parseSearch,
  primaryContact,
  resolveAction,
  sortTickets,
  statusCounts,
  subjectFor,
  toTicket,
  type Ticket,
} from './ticket-rules';

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't1',
    status: 'new',
    category: 'playback',
    message: 'EP 13 won’t play. Stuck buffering.',
    contactPhone: '+919810000210',
    contactEmail: 'viewer.one@example.com',
    internalNote: '',
    platform: 'ios',
    appVersion: '1.0.0',
    createdAt: '2026-11-04T15:33:00Z',
    updatedAt: '2026-11-06T09:54:00Z',
    ...overrides,
  };
}

describe('toTicket', () => {
  const row: Tables<'feedback'> = {
    id: 'a',
    user_id: 'u',
    created_at: '2026-11-04T15:33:00Z',
    updated_at: '2026-11-05T15:33:00Z',
    category: 'bug',
    message: 'Something broke badly',
    contact_ok: true,
    contact_email: 'a@b.co',
    contact_phone: null,
    internal_note: 'note',
    app_version: '1.0.0',
    platform: 'web',
    os_version: '',
    app_language: 'en',
    status: 'open',
  };

  it('maps a row', () => {
    expect(toTicket(row)).toMatchObject({ id: 'a', status: 'open', contactPhone: null, internalNote: 'note', updatedAt: '2026-11-05T15:33:00Z' });
  });
  it('drops a row with a status it does not know', () => {
    expect(toTicket({ ...row, status: 'closed' })).toBeNull();
  });
});

describe('subjectFor and categoryLabel', () => {
  it('uses the first sentence', () => {
    expect(subjectFor('EP 13 won’t play, stuck buffering. Tried on wifi and mobile data.')).toBe('EP 13 won’t play, stuck buffering');
  });
  it('uses only the first line', () => {
    expect(subjectFor('Crash on launch\nIt closes at once.')).toBe('Crash on launch');
  });
  it('keeps a message without punctuation', () => {
    expect(subjectFor('please add more tamil series')).toBe('please add more tamil series');
  });
  it('cuts a long first sentence to 70 characters with an ellipsis', () => {
    const subject = subjectFor('a'.repeat(100));
    expect(Array.from(subject)).toHaveLength(70);
    expect(subject.endsWith('…')).toBe(true);
  });
  it('has a fallback for an empty message', () => {
    expect(subjectFor('   ')).toBe('No subject');
  });
  it('labels topics', () => {
    expect(categoryLabel('playback')).toBe('Playback');
    expect(categoryLabel('weird')).toBe('Weird');
    expect(categoryLabel('')).toBe('Other');
  });
});

describe('normalizePhone', () => {
  it('ignores spaces, dashes and brackets', () => {
    expect(normalizePhone('+91 98100-00210')).toBe('+919810000210');
    expect(normalizePhone(' (+91) 98100 00210 ')).toBe('+919810000210');
  });
  it('reads a bare 10-digit number as +91', () => {
    expect(normalizePhone('9810000210')).toBe('+919810000210');
    expect(normalizePhone('09810000210')).toBe('+919810000210');
    expect(normalizePhone('919810000210')).toBe('+919810000210');
    expect(normalizePhone('00919810000210')).toBe('+919810000210');
  });
  it('accepts other countries only with a +', () => {
    expect(normalizePhone('+44 20 7123 4567')).toBe('+442071234567');
    expect(normalizePhone('2071234567')).toBeNull();
  });
  it('rejects partial, masked and non-numbers', () => {
    expect(normalizePhone('98100')).toBeNull();
    expect(normalizePhone('+91 98XXX XX210')).toBeNull();
    expect(normalizePhone('abc')).toBeNull();
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone('+0123456789')).toBeNull();
  });
});

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail('  Viewer.One@Example.COM ')).toBe('viewer.one@example.com');
  });
  it('rejects incomplete addresses', () => {
    expect(normalizeEmail('viewer@')).toBeNull();
    expect(normalizeEmail('viewer@example')).toBeNull();
    expect(normalizeEmail('two words@example.com')).toBeNull();
  });
});

describe('search: exact match only', () => {
  const phone = ticket({ id: 'p', contactPhone: '+919810000210', contactEmail: '' });
  const email = ticket({ id: 'e', contactPhone: null, contactEmail: 'viewer.two@example.com' });
  const none = ticket({ id: 'n', contactPhone: null, contactEmail: '' });
  const all = [phone, email, none];

  it('parses the three kinds and the empty box', () => {
    expect(parseSearch('')).toEqual({ kind: 'empty' });
    expect(parseSearch('  ')).toEqual({ kind: 'empty' });
    expect(parseSearch('+91 98100 00210')).toEqual({ kind: 'phone', value: '+919810000210' });
    expect(parseSearch('Viewer.Two@example.com')).toEqual({ kind: 'email', value: 'viewer.two@example.com' });
    expect(parseSearch('98100')).toEqual({ kind: 'invalid' });
    expect(parseSearch('viewer@')).toEqual({ kind: 'invalid' });
  });
  it('matches the full phone in any formatting', () => {
    expect(filterTickets(all, 'all', '98100 00210').map((t) => t.id)).toEqual(['p']);
    expect(filterTickets(all, 'all', '+919810000210').map((t) => t.id)).toEqual(['p']);
  });
  it('matches the full email, ignoring case', () => {
    expect(filterTickets(all, 'all', 'VIEWER.TWO@example.com').map((t) => t.id)).toEqual(['e']);
  });
  it('never matches part of a number', () => {
    expect(filterTickets(all, 'all', '9810000')).toEqual([]);
    expect(filterTickets(all, 'all', '+91981')).toEqual([]);
    expect(filterTickets(all, 'all', '8100002')).toEqual([]);
    expect(filterTickets(all, 'all', '+91 98XXX XX210')).toEqual([]);
  });
  it('never matches part of an email', () => {
    expect(filterTickets(all, 'all', 'viewer.two@example')).toEqual([]);
    expect(filterTickets(all, 'all', 'viewer.two')).toEqual([]);
    expect(filterTickets(all, 'all', '@example.com')).toEqual([]);
  });
  it('does not let an empty email match a ticket without one', () => {
    expect(matchesSearch(none, { kind: 'email', value: '' })).toBe(false);
  });
  it('combines the pill and the search', () => {
    const a = ticket({ id: 'a', status: 'new' });
    const b = ticket({ id: 'b', status: 'resolved' });
    expect(filterTickets([a, b], 'resolved', '9810000210').map((t) => t.id)).toEqual(['b']);
    expect(filterTickets([a, b], 'all', '9810000210').map((t) => t.id)).toEqual(['a', 'b']);
    expect(filterTickets([a, b], 'open', '')).toEqual([]);
  });
});

describe('sortTickets', () => {
  it('puts the latest activity first and does not change the input', () => {
    const older = ticket({ id: 'old', updatedAt: '2026-11-01T00:00:00Z' });
    const newer = ticket({ id: 'new', updatedAt: '2026-11-05T00:00:00Z' });
    const input = [older, newer];
    expect(sortTickets(input).map((t) => t.id)).toEqual(['new', 'old']);
    expect(input[0]).toBe(older);
  });
});

describe('contact and other tickets from the same sender', () => {
  it('prefers the phone, then the email, then none', () => {
    expect(primaryContact(ticket())).toEqual({ kind: 'phone', value: '+919810000210' });
    expect(primaryContact(ticket({ contactPhone: null }))).toEqual({ kind: 'email', value: 'viewer.one@example.com' });
    expect(primaryContact(ticket({ contactPhone: null, contactEmail: '' }))).toEqual({ kind: 'none' });
  });
  it('finds others by the same phone or the same email, excluding itself', () => {
    const me = ticket({ id: 'me' });
    const samePhone = ticket({ id: 'p', contactEmail: 'other@example.com', updatedAt: '2026-11-02T00:00:00Z' });
    const sameEmail = ticket({ id: 'e', contactPhone: '+919700000884', updatedAt: '2026-11-03T00:00:00Z' });
    const stranger = ticket({ id: 's', contactPhone: '+919700000884', contactEmail: 'x@example.com' });
    expect(otherTicketsFrom([me, samePhone, sameEmail, stranger], me).map((t) => t.id)).toEqual(['e', 'p']);
  });
  it('does not group tickets that both have no contact', () => {
    const a = ticket({ id: 'a', contactPhone: null, contactEmail: '' });
    const b = ticket({ id: 'b', contactPhone: null, contactEmail: '' });
    expect(otherTicketsFrom([a, b], a)).toEqual([]);
  });
});

describe('counts', () => {
  const list = [
    ticket({ status: 'new' }),
    ticket({ status: 'open' }),
    ticket({ status: 'open' }),
    ticket({ status: 'resolved' }),
    ticket({ status: 'resolved' }),
  ];
  it('counts new and open as open', () => {
    expect(openTicketCount(list)).toBe(3);
    expect(openTicketCount([])).toBe(0);
    expect(openTicketCount([{ status: 'resolved' }])).toBe(0);
  });
  it('counts every pill', () => {
    expect(statusCounts(list)).toEqual({ all: 5, new: 1, open: 2, resolved: 2, openTotal: 3 });
  });
});

describe('status changes', () => {
  it('lists what each status can become', () => {
    expect(allowedNextStatuses('new')).toEqual(['open', 'resolved']);
    expect(allowedNextStatuses('open')).toEqual(['resolved']);
    expect(allowedNextStatuses('resolved')).toEqual(['open']);
  });
  it('allows only those moves', () => {
    expect(canChangeStatus('new', 'resolved')).toBe(true);
    expect(canChangeStatus('resolved', 'open')).toBe(true);
    expect(canChangeStatus('open', 'new')).toBe(false);
    expect(canChangeStatus('resolved', 'new')).toBe(false);
    expect(canChangeStatus('open', 'open')).toBe(false);
  });
  it('switches the main button between Mark resolved and Reopen', () => {
    expect(resolveAction('new')).toEqual({ label: 'Mark resolved', to: 'resolved' });
    expect(resolveAction('open')).toEqual({ label: 'Mark resolved', to: 'resolved' });
    expect(resolveAction('resolved')).toEqual({ label: 'Reopen', to: 'open' });
  });
});

describe('internal note', () => {
  it('is limited to 2000 characters', () => {
    expect(noteError('a'.repeat(2000))).toBeNull();
    expect(noteError('a'.repeat(2001))).toMatch(/2000/);
  });
  it('drops trailing whitespace only', () => {
    expect(normalizeNote('  hello \n ')).toBe('  hello');
  });
  it('is dirty only when the text really changed', () => {
    expect(isNoteDirty('abc', 'abc')).toBe(false);
    expect(isNoteDirty('abc', 'abc  \n')).toBe(false);
    expect(isNoteDirty('abc', 'abcd')).toBe(true);
    expect(isNoteDirty('', 'x')).toBe(true);
  });
});

describe('gmailComposeUrl', () => {
  it('opens a Gmail compose window to the address with a Re: subject', () => {
    const url = new URL(gmailComposeUrl('viewer.one@example.com', 'EP 13 won’t play'));
    expect(url.origin + url.pathname).toBe('https://mail.google.com/mail/');
    expect(url.searchParams.get('view')).toBe('cm');
    expect(url.searchParams.get('to')).toBe('viewer.one@example.com');
    expect(url.searchParams.get('su')).toBe('Re: EP 13 won’t play');
  });
});
