import { fetchProfileDetails, parseProfileDetails, saveProfileDetails } from '@/features/edit-profile/profile-details-actions';
import { FAKE_PUBLIC_PREFIX } from '@/test-support/profile-supabase-fake';

jest.mock('@/lib/supabase', () => {
  const { createProfileSupabaseFake } = jest.requireActual<typeof import('@/test-support/profile-supabase-fake')>(
    '@/test-support/profile-supabase-fake',
  );
  return createProfileSupabaseFake();
});

const fake = jest.requireMock<ReturnType<typeof import('@/test-support/profile-supabase-fake').createProfileSupabaseFake>>(
  '@/lib/supabase',
);
const NOW = 1767225600000;
const newPhoto = { kind: 'new' as const, photo: { uri: 'file:///new.jpg', base64: 'T25TdGFy' } };
const bytes = (body: unknown) => String.fromCharCode(...new Uint8Array(body as ArrayBuffer));

describe('Edit profile actions (6.3)', () => {
  beforeEach(() => fake.reset());

  it('reads the three columns; non-text values read as null', async () => {
    fake.state.row = { display_name: 'Priya', contact_email: '', avatar_url: null };
    await expect(fetchProfileDetails('u1')).resolves.toEqual({ displayName: 'Priya', contactEmail: '', avatarUrl: null });
    expect(parseProfileDetails({ display_name: 5, contact_email: undefined })).toEqual({
      displayName: null,
      contactEmail: null,
      avatarUrl: null,
    });
  });

  it('a failed read throws', async () => {
    fake.state.failSelect = true;
    await expect(fetchProfileDetails('u1')).rejects.toThrow('select failed');
  });

  it('name / email only: one update with just those columns, no storage calls', async () => {
    const saved = await saveProfileDetails({
      userId: 'u1',
      patch: { display_name: 'Priya S' },
      photo: { kind: 'keep' },
      storedAvatarUrl: null,
    });
    expect(fake.state.calls).toEqual(['update {"display_name":"Priya S"}']);
    expect(saved.displayName).toBe('Priya S');
  });

  it('new photo: upload (ArrayBuffer, JPEG, no upsert) → URL saved → old file deleted, in that order', async () => {
    const old = 'u1/1000.jpg';
    fake.state.files.add(old);
    fake.state.row.avatar_url = `${FAKE_PUBLIC_PREFIX}${old}`;
    const saved = await saveProfileDetails(
      { userId: 'u1', patch: {}, photo: newPhoto, storedAvatarUrl: `${FAKE_PUBLIC_PREFIX}${old}` },
      () => NOW,
    );
    const url = `${FAKE_PUBLIC_PREFIX}u1/${NOW}.jpg`;
    expect(fake.state.calls).toEqual([`upload u1/${NOW}.jpg`, `update {"avatar_url":"${url}"}`, `remove ${old}`]);
    expect(fake.state.uploads[0]?.body).toBeInstanceOf(ArrayBuffer);
    expect(bytes(fake.state.uploads[0]?.body)).toBe('OnStar');
    expect(fake.state.uploads[0]?.options).toEqual({ contentType: 'image/jpeg', upsert: false });
    expect(saved.avatarUrl).toBe(url);
    expect([...fake.state.files]).toEqual([`u1/${NOW}.jpg`]);
  });

  it('never deletes Google’s photo or another user’s file', async () => {
    await saveProfileDetails(
      { userId: 'u1', patch: {}, photo: newPhoto, storedAvatarUrl: 'https://lh3.googleusercontent.com/a/p' },
      () => NOW,
    );
    await saveProfileDetails({ userId: 'u1', patch: {}, photo: newPhoto, storedAvatarUrl: `${FAKE_PUBLIC_PREFIX}u2/1.jpg` }, () => NOW + 1);
    expect(fake.state.calls.filter((call) => call.startsWith('remove'))).toEqual([]);
  });

  it("Remove photo: avatar_url = '' and our old file deleted", async () => {
    const old = 'u1/1000.jpg';
    await saveProfileDetails({ userId: 'u1', patch: {}, photo: { kind: 'remove' }, storedAvatarUrl: `${FAKE_PUBLIC_PREFIX}${old}` });
    expect(fake.state.calls).toEqual(['update {"avatar_url":""}', `remove ${old}`]);
  });

  it('upload fails: nothing written, error thrown', async () => {
    fake.state.failUpload = true;
    await expect(
      saveProfileDetails({ userId: 'u1', patch: { display_name: 'X' }, photo: newPhoto, storedAvatarUrl: null }, () => NOW),
    ).rejects.toThrow('upload failed');
    expect(fake.state.calls).toEqual([`upload u1/${NOW}.jpg`]);
  });

  it('row write fails after the upload: the new file is deleted again and the old one kept', async () => {
    const old = 'u1/1000.jpg';
    fake.state.files.add(old);
    fake.state.failUpdate = true;
    await expect(
      saveProfileDetails({ userId: 'u1', patch: {}, photo: newPhoto, storedAvatarUrl: `${FAKE_PUBLIC_PREFIX}${old}` }, () => NOW),
    ).rejects.toThrow('update failed');
    expect(fake.state.calls).toEqual([`upload u1/${NOW}.jpg`, expect.stringMatching(/^update /), `remove u1/${NOW}.jpg`]);
    expect([...fake.state.files]).toEqual([old]);
  });
});
