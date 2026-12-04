import type { Session } from '@supabase/supabase-js';

import { DELETE_ACCOUNT_COPY } from '@/constants/delete-account';
import {
  deleteAccountAccess,
  deleteFailureFor,
  deleteFailureMessage,
  isConfirmed,
  statusOfInvokeError,
} from '@/features/delete-account/delete-account';

const google = { user: { id: 'u1', is_anonymous: false } } as unknown as Session;
const guest = { user: { id: 'g1', is_anonymous: true } } as unknown as Session;

describe('Delete account rules (6.5)', () => {
  describe('isConfirmed (6.5-C)', () => {
    it.each([
      ['DELETE', true],
      ['  DELETE  ', true],
      ['DELETE\n', true],
      ['\tDELETE', true],
      ['delete', false],
      ['Delete', false],
      ['DELET', false],
      ['DELETEE', false],
      ['DE LETE', false],
      ['DELETE DELETE', false],
      ['', false],
      ['   ', false],
    ])('%j → %s', (value, expected) => {
      expect(isConfirmed(value)).toBe(expected);
    });
  });

  describe('deleteAccountAccess (6.5-G)', () => {
    it('restoring while the session is being read', () => {
      expect(deleteAccountAccess('restoring', google)).toBe('restoring');
      expect(deleteAccountAccess('restoring', null)).toBe('restoring');
    });

    it('Google users and guests have an account; no session gets the Sign in card', () => {
      expect(deleteAccountAccess('ready', google)).toBe('hasAccount');
      expect(deleteAccountAccess('ready', guest)).toBe('hasAccount');
      expect(deleteAccountAccess('ready', null)).toBe('noAccount');
    });
  });

  describe('failures (6.5-K)', () => {
    it.each([
      [null, true, 'offline'],
      [500, true, 'offline'],
      [401, false, 'expired'],
      [403, false, 'failed'],
      [500, false, 'failed'],
      [null, false, 'failed'],
    ] as const)('status %s, offline %s → %s', (status, offline, expected) => {
      expect(deleteFailureFor(status, offline)).toBe(expected);
    });

    it('messages', () => {
      expect(deleteFailureMessage('offline')).toBe("You're offline. Connect and try again.");
      expect(deleteFailureMessage('expired')).toBe('Your session has expired. Sign in again to delete your account.');
      expect(deleteFailureMessage('failed')).toBe("Couldn't delete your account. Please try again.");
      expect(DELETE_ACCOUNT_COPY.confirmError).toBe('Type DELETE to confirm.');
    });

    it('reads the status from a FunctionsHttpError’s Response', () => {
      expect(statusOfInvokeError({ name: 'FunctionsHttpError', context: { status: 401 } })).toBe(401);
      expect(statusOfInvokeError({ name: 'FunctionsFetchError', context: new Error('x') })).toBeNull();
      expect(statusOfInvokeError(new Error('x'))).toBeNull();
      expect(statusOfInvokeError(null)).toBeNull();
    });
  });

  it('copy: four things removed, the wireframe’s three plus profile, photo and preferences (6.5-B)', () => {
    expect(DELETE_ACCOUNT_COPY.removes).toEqual([
      'Your coins and bonus coins',
      'Unlocked episodes and VIP access',
      'Watch history and My List',
      'Your profile, photo and preferences',
    ]);
  });
});
