import type { Session } from '@supabase/supabase-js';

import { PROFILE_COPY, PROFILE_ROWS } from '@/constants/profile-screen';
import {
  identityFor,
  initialsFor,
  languageValue,
  profileRowName,
  profileRowRole,
} from '@/features/profile/profile';
import type { ProfileRow, ProfileRowId } from '@/types/profile';

const sessionWith = (user: Record<string, unknown>) => ({ user: { id: 'user-1', ...user } }) as unknown as Session;
const rowOf = (id: ProfileRowId) => PROFILE_ROWS.find((row) => row.id === id) as ProfileRow;

describe('identityFor', () => {
  it('is restoring until Supabase reports the stored session', () => {
    expect(identityFor(null, 'restoring')).toEqual({ kind: 'restoring' });
  });

  it('treats no session and an anonymous user as a guest', () => {
    expect(identityFor(null, 'ready')).toEqual({ kind: 'guest' });
    expect(identityFor(sessionWith({ is_anonymous: true, email: '' }), 'ready')).toEqual({ kind: 'guest' });
  });

  it('shows the Google name, the email underneath and the photo', () => {
    const session = sessionWith({
      is_anonymous: false,
      email: 'priya@gmail.com',
      user_metadata: { full_name: 'Priya Sharma', avatar_url: 'https://lh3.example/p.jpg' },
    });
    expect(identityFor(session, 'ready')).toEqual({
      kind: 'signedIn',
      name: 'Priya Sharma',
      email: 'priya@gmail.com',
      photoUrl: 'https://lh3.example/p.jpg',
      initials: 'PS',
    });
  });

  it('falls back to `name` and `picture` when Google sends those instead', () => {
    const session = sessionWith({ email: 'a@b.co', user_metadata: { name: ' Arjun ', picture: 'https://x/y.png' } });
    expect(identityFor(session, 'ready')).toMatchObject({ name: 'Arjun', photoUrl: 'https://x/y.png', initials: 'A' });
  });

  it('puts the email on the name line, with no second line, when there is no name (6.1-L)', () => {
    const session = sessionWith({ email: 'dev@gmail.com', user_metadata: { full_name: '   ' } });
    expect(identityFor(session, 'ready')).toEqual({
      kind: 'signedIn',
      name: 'dev@gmail.com',
      email: null,
      photoUrl: null,
      initials: 'D',
    });
  });

  it('still has a name with neither a name nor an email', () => {
    expect(identityFor(sessionWith({ user_metadata: {} }), 'ready')).toMatchObject({ name: PROFILE_COPY.title, email: null });
  });

  it('ignores metadata that is not text', () => {
    const session = sessionWith({ email: 'a@b.co', user_metadata: { full_name: 42, avatar_url: { url: 'x' } } });
    expect(identityFor(session, 'ready')).toMatchObject({ name: 'a@b.co', photoUrl: null });
  });

  it('reads Google\'s name and photo from the identity of a guest who linked it', () => {
    const session = sessionWith({
      email: 'priya@gmail.com',
      user_metadata: {},
      identities: [{ provider: 'google', identity_data: { full_name: 'Priya Sharma', avatar_url: 'https://x/p.png' } }],
    });
    expect(identityFor(session, 'ready')).toMatchObject({ name: 'Priya Sharma', photoUrl: 'https://x/p.png' });
  });
});

describe('initialsFor', () => {
  it('takes the first and last word of a name', () => {
    expect(initialsFor('Priya Sharma')).toBe('PS');
    expect(initialsFor('anil kumar reddy')).toBe('AR');
    expect(initialsFor('Meera')).toBe('M');
  });

  it('takes the first letter of an email’s local part', () => {
    expect(initialsFor('zoya.k@gmail.com')).toBe('Z');
  });

  it('keeps whole characters for non-Latin names', () => {
    expect(initialsFor('राहुल शर्मा')).toBe('रश');
  });

  it('is empty for empty text', () => {
    expect(initialsFor('')).toBe('');
  });
});

describe('languageValue', () => {
  it('lists the content languages in catalogue order', () => {
    expect(languageValue(['english', 'hindi'])).toBe('Hindi, English');
    expect(languageValue(['tamil'])).toBe('Tamil');
  });

  it('reads "All languages" when none are saved (as Home)', () => {
    expect(languageValue([])).toBe(PROFILE_COPY.allLanguages);
  });

  it('shows nothing while loading or after an error', () => {
    expect(languageValue(undefined)).toBeNull();
  });
});

describe('rows', () => {
  it('follows the wireframe order', () => {
    expect(PROFILE_ROWS.map((row) => row.label)).toEqual([
      'My wallet',
      'Purchase history',
      'Rewards',
      'Language',
      'Feedback',
      'Share OnStar TV',
    ]);
  });

  it('names coming-soon rows, the Language value and plain rows', () => {
    expect(profileRowName(rowOf('wallet'), null)).toBe('My wallet, coming soon');
    expect(profileRowName(rowOf('rewards'), null)).toBe('Rewards, coming soon');
    expect(profileRowName(rowOf('language'), 'Hindi, English')).toBe('Language, Hindi, English');
    expect(profileRowName(rowOf('language'), null)).toBe('Language');
    expect(profileRowName(rowOf('share'), null)).toBe('Share OnStar TV');
  });

  it('makes page rows links and in-place rows buttons', () => {
    expect(PROFILE_ROWS.map((row) => [row.id, profileRowRole(row)])).toEqual([
      ['wallet', 'button'],
      ['purchases', 'button'],
      ['rewards', 'button'],
      ['language', 'link'],
      ['feedback', 'link'],
      ['share', 'button'],
    ]);
  });

  it('words the toasts like "Subscription feature is coming soon"', () => {
    expect(PROFILE_ROWS.filter((row) => row.comingSoon).map((row) => PROFILE_COPY.comingSoon(row.comingSoon ?? ''))).toEqual([
      'Wallet feature is coming soon',
      'Purchase history feature is coming soon',
      'Rewards feature is coming soon',
    ]);
  });
});
