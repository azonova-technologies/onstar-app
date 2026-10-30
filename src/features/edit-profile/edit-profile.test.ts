import type { Session } from '@supabase/supabase-js';

import { EDIT_PROFILE_COPY } from '@/constants/edit-profile';
import {
  avatarPath,
  baselineFor,
  changedColumns,
  draftFor,
  emailError,
  isDirty,
  isUntouched,
  isValid,
  nameError,
  normalizeEmail,
  ownAvatarPath,
  previewPhotoUrl,
  squareCrop,
} from '@/features/edit-profile/edit-profile';
import { effectivePhotoUrl, identityFor } from '@/features/profile/profile';
import { base64ToArrayBuffer } from '@/lib/base64';
import type { ProfileDetails } from '@/types/edit-profile';

const PREFIX = 'https://demo.supabase.co/storage/v1/object/public/avatars/';
const google = {
  user: {
    id: 'u1',
    is_anonymous: false,
    email: 'Priya.Sharma@Gmail.com',
    user_metadata: { full_name: 'Priya Sharma', picture: 'https://lh3.googleusercontent.com/a/p' },
  },
} as unknown as Session;
const nothing: ProfileDetails = { displayName: null, contactEmail: null, avatarUrl: null };
const photo = { kind: 'new' as const, photo: { uri: 'file:///new.jpg', base64: 'T25TdGFy' } };

describe('Edit profile rules (6.3)', () => {
  describe('name', () => {
    it('is required after trimming', () => {
      expect(nameError('')).toBe(EDIT_PROFILE_COPY.nameRequired);
      expect(nameError('   ')).toBe(EDIT_PROFILE_COPY.nameRequired);
      expect(nameError(' P ')).toBeNull();
    });

    it('allows 1–50 characters, counting a Hindi letter or an emoji as one', () => {
      expect(nameError('a'.repeat(50))).toBeNull();
      expect(nameError(`  ${'a'.repeat(50)}  `)).toBeNull();
      expect(nameError('a'.repeat(51))).toBe(EDIT_PROFILE_COPY.nameTooLong);
      expect(nameError('😀'.repeat(50))).toBeNull();
      expect(nameError('प्रिया')).toBeNull();
    });
  });

  describe('email', () => {
    it('is optional (6.3-A)', () => {
      expect(emailError('')).toBeNull();
      expect(emailError('   ')).toBeNull();
    });

    it.each(['you@example.com', ' You@Example.COM ', 'a.b+c@sub.example.co.in'])('accepts %p', (email) => {
      expect(emailError(email)).toBeNull();
    });

    it.each(['you', 'you@', '@example.com', 'you@example', 'you @example.com', 'a@b@c.com'])('rejects %p', (email) => {
      expect(emailError(email)).toBe(EDIT_PROFILE_COPY.emailInvalid);
    });

    it('allows at most 254 characters', () => {
      const local = 'a'.repeat(64);
      const at254 = `${local}@${'b'.repeat(254 - 64 - 1 - 4)}.com`;
      expect(at254).toHaveLength(254);
      expect(emailError(at254)).toBeNull();
      expect(emailError(`a${at254}`)).toBe(EDIT_PROFILE_COPY.emailTooLong);
    });

    it('is trimmed and lowercased', () => {
      expect(normalizeEmail('  You@Example.COM ')).toBe('you@example.com');
    });

    it('a form is valid only when both fields are', () => {
      expect(isValid({ name: 'Priya', email: '' })).toBe(true);
      expect(isValid({ name: '', email: '' })).toBe(false);
      expect(isValid({ name: 'Priya', email: 'nope' })).toBe(false);
    });
  });

  describe('starting values (6.3-C, D)', () => {
    it('nothing saved: Google name, lowercased sign-in email and Google photo', () => {
      expect(baselineFor(nothing, google)).toEqual({
        name: 'Priya Sharma',
        emailDraft: 'priya.sharma@gmail.com',
        emailStored: null,
        photoUrl: 'https://lh3.googleusercontent.com/a/p',
        storedAvatarUrl: null,
      });
    });

    it('saved values win over Google', () => {
      const saved = { displayName: 'Priya S', contactEmail: 'bills@example.com', avatarUrl: `${PREFIX}u1/1.jpg` };
      expect(baselineFor(saved, google)).toMatchObject({
        name: 'Priya S',
        emailDraft: 'bills@example.com',
        emailStored: 'bills@example.com',
        photoUrl: `${PREFIX}u1/1.jpg`,
      });
    });

    it("'' means removed on purpose: no Google photo, no prefilled email (6.3-T)", () => {
      const cleared = { displayName: null, contactEmail: '', avatarUrl: '' };
      expect(baselineFor(cleared, google)).toMatchObject({ emailDraft: '', emailStored: '', photoUrl: null });
    });

    it('no Google data: empty name, email and photo', () => {
      const bare = { user: { id: 'u1', is_anonymous: false } } as unknown as Session;
      expect(baselineFor(nothing, bare)).toMatchObject({ name: '', emailDraft: '', photoUrl: null });
    });
  });

  describe('dirty state and changed columns', () => {
    const saved = baselineFor({ displayName: 'Priya', contactEmail: 'bills@example.com', avatarUrl: null }, google);

    it('nothing changed: not dirty, nothing to write', () => {
      expect(isDirty(saved, draftFor(saved))).toBe(false);
      expect(changedColumns(saved, draftFor(saved))).toEqual({});
    });

    it('spaces and capitals alone are not a change', () => {
      const draft = { ...draftFor(saved), name: '  Priya ', email: ' Bills@Example.com' };
      expect(isDirty(saved, draft)).toBe(false);
    });

    it('writes only what changed, normalized', () => {
      expect(changedColumns(saved, { ...draftFor(saved), name: ' Priya Sharma ' })).toEqual({ display_name: 'Priya Sharma' });
      expect(changedColumns(saved, { ...draftFor(saved), email: ' New@Example.com ' })).toEqual({ contact_email: 'new@example.com' });
    });

    it("emptying a saved email stores '' (no Google fallback later)", () => {
      expect(changedColumns(saved, { ...draftFor(saved), email: '' })).toEqual({ contact_email: '' });
    });

    it('a photo change alone is dirty and writes no name or email', () => {
      const draft = { ...draftFor(saved), photo };
      expect(isDirty(saved, draft)).toBe(true);
      expect(changedColumns(saved, draft)).toEqual({});
    });

    it('the Google email prefill counts as a change, so one Save stores it (6.3-C)', () => {
      const fresh = baselineFor(nothing, google);
      expect(isDirty(fresh, draftFor(fresh))).toBe(true);
      expect(changedColumns(fresh, draftFor(fresh))).toEqual({ contact_email: 'priya.sharma@gmail.com' });
      // The Google name is shown but not written until changed.
      expect(changedColumns(fresh, draftFor(fresh))).not.toHaveProperty('display_name');
      // Emptying the prefill stores "none".
      expect(changedColumns(fresh, { ...draftFor(fresh), email: '' })).toEqual({ contact_email: '' });
    });

    it('untouched: nothing typed or picked (a Google prefill still counts as untouched)', () => {
      const fresh = baselineFor(nothing, google);
      expect(isUntouched(fresh, draftFor(fresh))).toBe(true);
      expect(isDirty(fresh, draftFor(fresh))).toBe(true);
      expect(isUntouched(fresh, { ...draftFor(fresh), name: 'X' })).toBe(false);
      expect(isUntouched(fresh, { ...draftFor(fresh), photo })).toBe(false);
    });

    it('nothing stored and no Google email: an empty field is not a change', () => {
      const bare = baselineFor(nothing, { user: { id: 'u1', is_anonymous: false } } as unknown as Session);
      expect(isDirty(bare, { ...draftFor(bare), name: '' })).toBe(false);
    });
  });

  describe('photo', () => {
    const start = baselineFor({ displayName: 'Priya', contactEmail: '', avatarUrl: `${PREFIX}u1/1.jpg` }, google);

    it('the preview is the pick, nothing after Remove, else the starting photo', () => {
      expect(previewPhotoUrl(start, draftFor(start))).toBe(`${PREFIX}u1/1.jpg`);
      expect(previewPhotoUrl(start, { ...draftFor(start), photo })).toBe('file:///new.jpg');
      expect(previewPhotoUrl(start, { ...draftFor(start), photo: { kind: 'remove' } })).toBeNull();
    });

    it('a new file per save: {uid}/{timestamp}.jpg', () => {
      expect(avatarPath('u1', 1767225600000)).toBe('u1/1767225600000.jpg');
    });

    it('only this user’s own uploads count as ours (never Google’s or another user’s)', () => {
      expect(ownAvatarPath(`${PREFIX}u1/1.jpg`, 'u1', PREFIX)).toBe('u1/1.jpg');
      expect(ownAvatarPath(`${PREFIX}u1/1.jpg?v=2`, 'u1', PREFIX)).toBe('u1/1.jpg');
      expect(ownAvatarPath(`${PREFIX}u2/1.jpg`, 'u1', PREFIX)).toBeNull();
      expect(ownAvatarPath(`${PREFIX}u1/../u2/1.jpg`, 'u1', PREFIX)).toBeNull();
      expect(ownAvatarPath('https://lh3.googleusercontent.com/a/p', 'u1', PREFIX)).toBeNull();
      expect(ownAvatarPath('', 'u1', PREFIX)).toBeNull();
      expect(ownAvatarPath(null, 'u1', PREFIX)).toBeNull();
    });

    it('square crop: the largest centred square', () => {
      expect(squareCrop(3000, 4000)).toEqual({ originX: 0, originY: 500, width: 3000, height: 3000 });
      expect(squareCrop(1201, 800)).toEqual({ originX: 200, originY: 0, width: 800, height: 800 });
      expect(squareCrop(512, 512)).toEqual({ originX: 0, originY: 0, width: 512, height: 512 });
    });
  });

  describe('identity shown everywhere (6.3-E)', () => {
    it('saved name and photo first, then Google', () => {
      expect(identityFor(google, 'ready', { displayName: 'Pri', contactEmail: null, avatarUrl: `${PREFIX}u1/2.jpg` })).toEqual({
        kind: 'signedIn',
        name: 'Pri',
        email: 'Priya.Sharma@Gmail.com',
        photoUrl: `${PREFIX}u1/2.jpg`,
        initials: 'P',
      });
      expect(identityFor(google, 'ready', nothing)).toMatchObject({ name: 'Priya Sharma', photoUrl: 'https://lh3.googleusercontent.com/a/p' });
      expect(identityFor(google, 'ready')).toMatchObject({ name: 'Priya Sharma' });
    });

    it('a removed photo shows initials, not Google’s photo', () => {
      expect(identityFor(google, 'ready', { ...nothing, avatarUrl: '' })).toMatchObject({ photoUrl: null, initials: 'PS' });
      expect(effectivePhotoUrl(undefined, 'g')).toBe('g');
      expect(effectivePhotoUrl(null, 'g')).toBe('g');
      expect(effectivePhotoUrl('', 'g')).toBeNull();
    });

    it('guests stay guests whatever the row says', () => {
      const guest = { user: { id: 'g', is_anonymous: true } } as unknown as Session;
      expect(identityFor(guest, 'ready', { displayName: 'X', contactEmail: null, avatarUrl: null })).toEqual({ kind: 'guest' });
    });
  });

  describe('base64 → ArrayBuffer (RN upload, 6.3-N)', () => {
    const text = (buffer: ArrayBuffer) => String.fromCharCode(...new Uint8Array(buffer));

    it.each([
      ['T25TdGFy', 'OnStar'],
      ['TWE=', 'Ma'],
      ['TQ==', 'M'],
      ['', ''],
      ['data:image/jpeg;base64,T25TdGFy', 'OnStar'],
      ['T25T\ndGFy', 'OnStar'],
    ])('%p → %p', (input, expected) => {
      expect(text(base64ToArrayBuffer(input))).toBe(expected);
    });

    it('keeps binary bytes', () => {
      expect(Array.from(new Uint8Array(base64ToArrayBuffer('/9j/4A==')))).toEqual([0xff, 0xd8, 0xff, 0xe0]);
    });
  });
});
