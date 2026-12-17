import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { AccessibilityInfo, BackHandler, Linking, Platform, StyleSheet } from 'react-native';

import { EDIT_PROFILE_COPY, EDIT_PROFILE_LAYOUT } from '@/constants/edit-profile';
import { ROUTES, signInFromEditProfileHref } from '@/constants/routes';
import { SETTINGS_COLORS } from '@/constants/settings';
import { Colors } from '@/constants/theme';
import { profileDetailsQueryKey } from '@/features/edit-profile/profile-details-actions';
import { returnToProfile } from '@/features/profile/use-profile';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import { MOCK_SAVED_URI } from '@/test-support/expo-image-manipulator-mock';
import { denied, granted, picked } from '@/test-support/expo-image-picker-mock';
import { FAKE_PUBLIC_PREFIX } from '@/test-support/profile-supabase-fake';
import type { LayoutMetrics } from '@/types/home';
import EditProfileRoute from '../../app/edit-profile';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};
const mockStackOptions = jest.fn();

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => effect(), [effect]),
    Stack: { Screen: (props: { options: unknown }) => (mockStackOptions(props.options), null) },
  };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/supabase', () => {
  const { createProfileSupabaseFake } = jest.requireActual<typeof import('@/test-support/profile-supabase-fake')>(
    '@/test-support/profile-supabase-fake',
  );
  return createProfileSupabaseFake();
});
jest.mock('@/features/profile/use-profile', () => ({ returnToProfile: jest.fn() }));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'dark') }));

const fake = jest.requireMock<ReturnType<typeof import('@/test-support/profile-supabase-fake').createProfileSupabaseFake>>(
  '@/lib/supabase',
);
const layout = jest.mocked(useLayoutMetrics);
const picker = jest.mocked(ImagePicker);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 1440 };
const USER_ID = 'u1';
const OLD_FILE = 'u1/1000.jpg';
const google = {
  user: {
    id: USER_ID,
    is_anonymous: false,
    email: 'priya.sharma@gmail.com',
    user_metadata: { full_name: 'Priya Sharma' },
  },
} as unknown as Session;
const guest = { user: { id: 'g1', is_anonymous: true } } as unknown as Session;

let client = createQueryClient();

async function renderEdit({ waitForForm = true } = {}) {
  await render(
    <QueryClientProvider client={client}>
      <EditProfileRoute />
    </QueryClientProvider>,
  );
  if (waitForForm) await screen.findByTestId('edit-profile-form');
}

/** A profile with a saved name, receipts email and one of our photos. */
function savedProfile() {
  fake.state.row = {
    display_name: 'Priya',
    contact_email: 'bills@example.com',
    avatar_url: `${FAKE_PUBLIC_PREFIX}${OLD_FILE}`,
  };
  fake.state.files.add(OLD_FILE);
}

const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const field = (name: string) => screen.getByLabelText(name);
const saveButton = () => screen.getByRole('button', { name: EDIT_PROFILE_COPY.save });
const isDisabled = (node: { props: Record<string, unknown> }) =>
  Boolean((node.props.accessibilityState as { disabled?: boolean } | undefined)?.disabled ?? node.props['aria-disabled']);
const live = () => screen.getByTestId('toast-live-region');
const hidden = (testID: string) => screen.getByTestId(testID, { includeHiddenElements: true });
/** expo-image's test double keeps `source` as an array. */
const photoSource = () => [screen.getByTestId('edit-profile-photo-image').props.source].flat()[0];
const press = (node: Parameters<typeof fireEvent.press>[0]) => act(async () => fireEvent.press(node));
const type = (name: string, text: string) => act(async () => fireEvent.changeText(field(name), text));
const blur = (name: string) => act(async () => fireEvent(field(name), 'blur'));
const flush = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('Edit profile (6.3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fake.reset();
    savedProfile();
    mockRouter.canGoBack.mockReturnValue(true);
    client = createQueryClient();
    // Mutations too: their default 5-minute clean-up timer would keep Jest running (as the Taste picker suites).
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    jest.mocked(useColorScheme).mockReturnValue('dark');
    useAuthStore.setState({ session: google, status: 'ready' });
    picker.requestMediaLibraryPermissionsAsync.mockResolvedValue(granted() as never);
    picker.requestCameraPermissionsAsync.mockResolvedValue(granted() as never);
    picker.launchImageLibraryAsync.mockResolvedValue(picked() as never);
  });

  afterEach(async () => {
    await flush();
    client.clear();
  });

  describe('layout (wireframe 6.3 with the brief’s changes)', () => {
    it('header: ‹ Back, "Edit profile" level 1, Save; then photo, Name, Email, Mobile number', async () => {
      await renderEdit();
      const title = screen.getByRole('heading', { name: EDIT_PROFILE_COPY.title });
      expect(title.props['aria-level']).toBe(1);
      expect(screen.getByRole('button', { name: EDIT_PROFILE_COPY.back })).toBeTruthy();
      expect(saveButton()).toBeTruthy();
      expect(screen.getByRole('img', { name: EDIT_PROFILE_COPY.photoLabel })).toBeTruthy();
      expect(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto })).toBeTruthy();
      expect(field('Name').props.value).toBe('Priya');
      expect(field('Email').props.value).toBe('bills@example.com');
      expect(field('Email').props.placeholder).toBe('you@example.com');
      expect(screen.getByRole('button', { name: 'Mobile number, coming soon' })).toBeTruthy();
    });

    it('the label is just "Email", and the helper texts are the approved ones', async () => {
      await renderEdit();
      expect(screen.queryByText(/optional/i, { includeHiddenElements: true })).toBeNull();
      expect(screen.getByText('Email', { includeHiddenElements: true })).toBeTruthy();
      expect(screen.getByText(EDIT_PROFILE_COPY.emailHelp)).toBeTruthy();
      expect(screen.getByText(EDIT_PROFILE_COPY.mobilePlaceholder, { includeHiddenElements: true })).toBeTruthy();
      expect(screen.getByText(EDIT_PROFILE_COPY.mobileHelp, { includeHiddenElements: true })).toBeTruthy();
      expect(screen.queryByText(/OTP/, { includeHiddenElements: true })).toBeNull();
      expect(screen.queryByText(/\+91/, { includeHiddenElements: true })).toBeNull();
    });

    it('44 px targets: Back, Save, Change photo; fields at least 48 px', async () => {
      await renderEdit();
      expect(flat(saveButton()).minHeight).toBe(44);
      expect(flat(saveButton()).minWidth).toBe(44);
      expect(flat(screen.getByTestId('edit-profile-change-photo')).minHeight).toBe(44);
      expect(flat(field('Name')).minHeight).toBe(EDIT_PROFILE_LAYOUT.inputMinHeight);
      expect(flat(screen.getByTestId('edit-profile-mobile')).minHeight).toBe(EDIT_PROFILE_LAYOUT.inputMinHeight);
    });

    it('the mobile box is greyed and read-only: a toast says it is coming soon', async () => {
      await renderEdit();
      const box = screen.getByTestId('edit-profile-mobile');
      expect(flat(box).backgroundColor).toBe(Colors.dark.backgroundElement);
      expect(within(box).queryByLabelText(/./)).toBeNull();
      await press(box);
      expect(live()).toHaveTextContent(EDIT_PROFILE_COPY.mobileSoon);
      expect(hidden('toast')).toHaveTextContent(EDIT_PROFILE_COPY.mobileSoon);
      expect(fake.state.calls).toEqual(['select']);
    });

    it('dark colours', async () => {
      jest.mocked(useColorScheme).mockReturnValue('dark');
      await renderEdit();
      expect(flat(field('Name')).color).toBe(Colors.dark.text);
      expect(flat(field('Name')).backgroundColor).toBe(Colors.dark.background);
      expect(flat(screen.getByTestId('edit-profile-mobile')).backgroundColor).toBe(Colors.dark.backgroundElement);
      expect(flat(screen.getByText(EDIT_PROFILE_COPY.emailHelp)).color).toBe(Colors.dark.textSecondary);
      await type('Name', '');
      await blur('Name');
      expect(flat(screen.getByText(EDIT_PROFILE_COPY.nameRequired)).color).toBe(SETTINGS_COLORS.danger);
      expect(flat(field('Name')).borderColor).toBe(SETTINGS_COLORS.danger);
    });

    it('desktop: top bar, ‹ Profile back link, 32 px title, 480 px column, Save at the end', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderEdit();
      expect(screen.getByRole('button', { name: 'Profile' })).toBeTruthy(); // the top bar's avatar
      expect(flat(screen.getByRole('heading', { name: EDIT_PROFILE_COPY.title })).fontSize).toBe(32);
      expect(flat(screen.getByTestId('edit-profile-column')).maxWidth).toBe(EDIT_PROFILE_LAYOUT.wideMaxWidth);
      expect(screen.queryByTestId('edit-profile-save')).toBeNull();
      expect(screen.getAllByRole('button', { name: EDIT_PROFILE_COPY.save })).toHaveLength(1);
      // Web keeps Remove photo beside Change photo; tests run as iOS, so it isn't drawn here.
      // The back link matches the other profile pages (Settings / Notifications / Feedback).
      await press(screen.getByRole('button', { name: 'Back to Profile' }));
      expect(mockRouter.back).toHaveBeenCalled();
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('edit');
    });
  });

  describe('first draw', () => {
    it('cached values draw at once, with no skeleton', async () => {
      client.setQueryData(profileDetailsQueryKey(USER_ID), { displayName: 'Cached', contactEmail: '', avatarUrl: '' });
      fake.state.holdSelect = true;
      await renderEdit({ waitForForm: false });
      expect(screen.queryByTestId('edit-profile-skeleton')).toBeNull();
      expect(field('Name').props.value).toBe('Cached');
      expect(hidden('edit-profile-initials')).toBeTruthy();
      await act(async () => fake.state.release());
    });

    it('a fresher read replaces cached values while nothing is touched', async () => {
      client.setQueryData(profileDetailsQueryKey(USER_ID), { displayName: 'Cached', contactEmail: '', avatarUrl: '' });
      fake.state.holdSelect = true;
      await renderEdit({ waitForForm: false });
      expect(field('Name').props.value).toBe('Cached');
      await act(async () => fake.state.release());
      await waitFor(() => expect(field('Name').props.value).toBe('Priya'));
      expect(isDisabled(saveButton())).toBe(true);
    });

    it('…but never moves what the user typed', async () => {
      client.setQueryData(profileDetailsQueryKey(USER_ID), { displayName: 'Cached', contactEmail: '', avatarUrl: '' });
      fake.state.holdSelect = true;
      await renderEdit({ waitForForm: false });
      await type('Name', 'Typed');
      await act(async () => fake.state.release());
      await flush();
      expect(field('Name').props.value).toBe('Typed');
    });

    it('otherwise a skeleton (not a full-screen spinner), then the values', async () => {
      fake.state.holdSelect = true;
      await renderEdit({ waitForForm: false });
      expect(screen.getByTestId('edit-profile-skeleton')).toBeTruthy();
      expect(screen.getByRole('heading', { name: EDIT_PROFILE_COPY.title })).toBeTruthy();
      await act(async () => fake.state.release());
      await screen.findByTestId('edit-profile-form');
      expect(field('Name').props.value).toBe('Priya');
    });

    it('nothing saved yet: Google name and sign-in email; Save is on (the email prefill is a change, 6.3-C)', async () => {
      fake.reset();
      await renderEdit();
      expect(field('Name').props.value).toBe('Priya Sharma');
      expect(field('Email').props.value).toBe('priya.sharma@gmail.com');
      expect(isDisabled(saveButton())).toBe(false);
      await press(saveButton());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
      expect(fake.state.calls).toEqual(['select', 'update {"contact_email":"priya.sharma@gmail.com"}']);
    });

    it('nothing saved yet and nothing typed: Back leaves without "Discard changes?"', async () => {
      fake.reset();
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.back }));
      expect(screen.queryByRole('heading', { name: EDIT_PROFILE_COPY.discardTitle })).toBeNull();
      expect(mockRouter.back).toHaveBeenCalled();
    });

    it('a failed read: inline error with Retry, Save off; Retry loads the form', async () => {
      fake.state.failSelect = true;
      await renderEdit({ waitForForm: false });
      await screen.findByTestId('edit-profile-load-error');
      expect(screen.getByText(EDIT_PROFILE_COPY.loadFailed)).toBeTruthy();
      expect(isDisabled(saveButton())).toBe(true);
      fake.state.failSelect = false;
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.retry }));
      await screen.findByTestId('edit-profile-form');
      expect(field('Name').props.value).toBe('Priya');
    });
  });

  describe('validation and the Save state', () => {
    it('Save is off until something changes, and off again when changed back', async () => {
      await renderEdit();
      expect(isDisabled(saveButton())).toBe(true);
      await type('Name', 'Priya S');
      expect(isDisabled(saveButton())).toBe(false);
      await type('Name', ' Priya ');
      expect(isDisabled(saveButton())).toBe(true);
    });

    it('name: required, shown on blur, Save off', async () => {
      await renderEdit();
      await type('Name', '   ');
      expect(screen.queryByText(EDIT_PROFILE_COPY.nameRequired)).toBeNull();
      await blur('Name');
      expect(screen.getByText(EDIT_PROFILE_COPY.nameRequired)).toBeTruthy();
      expect(isDisabled(saveButton())).toBe(true);
      // The error is the field's hint on phones (aria-describedby on the web).
      expect(field('Name').props.accessibilityHint).toBe(EDIT_PROFILE_COPY.nameRequired);
    });

    it('name: more than 50 characters', async () => {
      await renderEdit();
      await type('Name', 'a'.repeat(51));
      await blur('Name');
      expect(screen.getByText(EDIT_PROFILE_COPY.nameTooLong)).toBeTruthy();
      expect(isDisabled(saveButton())).toBe(true);
    });

    it('email: format and length checked; empty is fine', async () => {
      await renderEdit();
      await type('Email', 'priya@');
      await blur('Email');
      expect(screen.getByText(EDIT_PROFILE_COPY.emailInvalid)).toBeTruthy();
      expect(isDisabled(saveButton())).toBe(true);
      await type('Email', `${'a'.repeat(250)}@b.com`);
      expect(screen.getByText(EDIT_PROFILE_COPY.emailTooLong)).toBeTruthy();
      await type('Email', '');
      expect(screen.queryByText(EDIT_PROFILE_COPY.emailInvalid)).toBeNull();
      expect(isDisabled(saveButton())).toBe(false);
    });

    it('Enter on a field saves when Save is on; shows the errors when it isn’t', async () => {
      await renderEdit();
      await act(async () => fireEvent(field('Email'), 'submitEditing'));
      expect(fake.state.calls).toEqual(['select']);
      await type('Name', '');
      await act(async () => fireEvent(field('Email'), 'submitEditing'));
      expect(screen.getByText(EDIT_PROFILE_COPY.nameRequired)).toBeTruthy();
      await type('Name', 'Priya S');
      await act(async () => fireEvent(field('Name'), 'submitEditing'));
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    });
  });

  describe('Save', () => {
    it('writes the changed columns only, normalized, then back to Profile with "Profile saved"', async () => {
      await renderEdit();
      await type('Name', '  Priya Sharma ');
      await type('Email', ' New@Example.COM ');
      await press(saveButton());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
      expect(fake.state.calls).toEqual(['select', 'update {"display_name":"Priya Sharma","contact_email":"new@example.com"}']);
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('edit', EDIT_PROFILE_COPY.saved);
      // Profile (and the top bar) read the new values from the cache at once.
      expect(client.getQueryData(profileDetailsQueryKey(USER_ID))).toMatchObject({
        displayName: 'Priya Sharma',
        contactEmail: 'new@example.com',
      });
    });

    it('with nothing behind, replaces itself with Profile', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      await renderEdit();
      await type('Name', 'P');
      await press(saveButton());
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile));
    });

    it('shows progress on the button while saving; fields locked', async () => {
      fake.state.holdUpdate = true;
      await renderEdit();
      await type('Name', 'Priya S');
      await press(saveButton());
      expect(screen.getByTestId('edit-profile-saving')).toBeTruthy();
      expect(saveButton().props['aria-busy'] ?? saveButton().props.accessibilityState?.busy).toBe(true);
      expect(field('Name').props.editable).toBe(false);
      // Back does nothing while saving.
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.back }));
      expect(screen.queryByTestId('edit-profile-discard-modal')).toBeNull();
      await act(async () => fake.state.release());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    });

    it('failure: stays, keeps the input, says so; editing again hides the message', async () => {
      fake.state.failUpdate = true;
      await renderEdit();
      await type('Name', 'Priya S');
      await press(saveButton());
      expect(await screen.findByText(EDIT_PROFILE_COPY.saveFailed)).toBeTruthy();
      expect(field('Name').props.value).toBe('Priya S');
      expect(mockRouter.back).not.toHaveBeenCalled();
      expect(isDisabled(saveButton())).toBe(false);
      await type('Name', 'Priya Sh');
      expect(screen.queryByText(EDIT_PROFILE_COPY.saveFailed)).toBeNull();
    });
  });

  describe('photo', () => {
    it('pick → preview at once → Save uploads → URL saved → old file deleted', async () => {
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto }));
      // Phones: a sheet with the camera, the library and Remove photo.
      expect(screen.getByRole('button', { name: EDIT_PROFILE_COPY.takePhoto })).toBeTruthy();
      expect(screen.getByRole('button', { name: EDIT_PROFILE_COPY.removePhoto })).toBeTruthy();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.chooseFromLibrary }));
      await waitFor(() => expect(photoSource()).toEqual({ uri: MOCK_SAVED_URI }));
      expect(live()).toHaveTextContent(EDIT_PROFILE_COPY.photoChanged);
      // Nothing uploaded before Save.
      expect(fake.state.calls).toEqual(['select']);

      await press(saveButton());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
      const [, upload, update, remove] = fake.state.calls;
      expect(upload).toMatch(/^upload u1\/\d+\.jpg$/);
      const newPath = upload?.slice('upload '.length);
      expect(update).toBe(`update {"avatar_url":"${FAKE_PUBLIC_PREFIX}${newPath}"}`);
      expect(remove).toBe(`remove ${OLD_FILE}`);
      expect([...fake.state.files]).toEqual([newPath]);
      expect(fake.state.uploads[0]?.body).toBeInstanceOf(ArrayBuffer);
    });

    it('camera from the sheet', async () => {
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto }));
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.takePhoto }));
      await waitFor(() => expect(picker.launchCameraAsync).toHaveBeenCalled());
      await waitFor(() => expect(isDisabled(saveButton())).toBe(false));
    });

    it('upload failure: stays with the message; the new photo and the row are untouched', async () => {
      fake.state.failUpload = true;
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto }));
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.chooseFromLibrary }));
      await waitFor(() => expect(isDisabled(saveButton())).toBe(false));
      await press(saveButton());
      expect(await screen.findByText(EDIT_PROFILE_COPY.saveFailed)).toBeTruthy();
      expect(fake.state.calls.some((call) => call.startsWith('update'))).toBe(false);
      expect(photoSource()).toEqual({ uri: MOCK_SAVED_URI });
      expect(fake.state.row.avatar_url).toBe(`${FAKE_PUBLIC_PREFIX}${OLD_FILE}`);
    });

    it("Remove photo: initials at once; Save stores '' and deletes our file", async () => {
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto }));
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.removePhoto }));
      expect(hidden('edit-profile-initials')).toBeTruthy();
      expect(live()).toHaveTextContent(EDIT_PROFILE_COPY.photoRemoved);
      await press(saveButton());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
      expect(fake.state.calls).toEqual(['select', 'update {"avatar_url":""}', `remove ${OLD_FILE}`]);
    });

    it('no photo: the sheet has no Remove photo', async () => {
      fake.state.row.avatar_url = '';
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto }));
      expect(screen.queryByRole('button', { name: EDIT_PROFILE_COPY.removePhoto })).toBeNull();
    });

    it('permission denied for good: message and Open settings', async () => {
      // Only the camera asks; the library picker needs no permission (R23, pick-photo.test.ts).
      const os = jest.replaceProperty(Platform, 'OS', 'android');
      const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
      picker.requestCameraPermissionsAsync.mockResolvedValue(denied(false) as never);
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto }));
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.takePhoto }));
      expect(await screen.findByTestId('edit-profile-photo-notice')).toHaveTextContent(EDIT_PROFILE_COPY.cameraDenied, { exact: false });
      expect(live()).toHaveTextContent(EDIT_PROFILE_COPY.cameraDenied, { exact: false });
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.openSettings }));
      expect(openSettings).toHaveBeenCalled();
      expect(isDisabled(saveButton())).toBe(true);
      openSettings.mockRestore();
      os.restore();
    });

    it('camera denied but can ask again: message without Open settings', async () => {
      picker.requestCameraPermissionsAsync.mockResolvedValue(denied(true) as never);
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto }));
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.takePhoto }));
      expect(await screen.findByTestId('edit-profile-photo-notice')).toHaveTextContent(EDIT_PROFILE_COPY.cameraDenied);
      expect(screen.queryByRole('button', { name: EDIT_PROFILE_COPY.openSettings })).toBeNull();
    });

    it('an unusable file: message, photo unchanged', async () => {
      picker.launchImageLibraryAsync.mockResolvedValue(picked({ mimeType: 'image/gif' }) as never);
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.changePhoto }));
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.chooseFromLibrary }));
      expect(await screen.findByTestId('edit-profile-photo-notice')).toHaveTextContent(EDIT_PROFILE_COPY.photoUnusable);
      expect(photoSource()).toEqual({ uri: `${FAKE_PUBLIC_PREFIX}${OLD_FILE}` });
    });
  });

  describe('leaving', () => {
    it('nothing changed: Back leaves at once, focus to Profile’s Edit', async () => {
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.back }));
      expect(mockRouter.back).toHaveBeenCalled();
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('edit');
    });

    it('nothing behind: Back goes to Profile', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      await renderEdit();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.back }));
      expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile);
    });

    it('unsaved changes: "Discard changes?" — Keep editing stays, Discard leaves', async () => {
      await renderEdit();
      await type('Name', 'Changed');
      expect(mockStackOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.back }));
      expect(screen.getByRole('heading', { name: EDIT_PROFILE_COPY.discardTitle })).toBeTruthy();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.keepEditing }));
      expect(screen.queryByRole('heading', { name: EDIT_PROFILE_COPY.discardTitle })).toBeNull();
      expect(field('Name').props.value).toBe('Changed');
      expect(mockRouter.back).not.toHaveBeenCalled();

      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.back }));
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.discard }));
      expect(mockRouter.back).toHaveBeenCalled();
      expect(fake.state.calls).toEqual(['select']);
    });

    it('Android Back asks the same question', async () => {
      const listeners: (() => boolean)[] = [];
      const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
        listeners.push(handler as () => boolean);
        return { remove: jest.fn() };
      });
      await renderEdit();
      await type('Name', 'Changed');
      let handled = false;
      await act(async () => {
        handled = listeners[listeners.length - 1]?.() ?? false;
      });
      expect(handled).toBe(true);
      expect(screen.getByRole('heading', { name: EDIT_PROFILE_COPY.discardTitle })).toBeTruthy();
      spy.mockRestore();
    });

    it('the ‹ Profile link asks too, and Discard then goes back to Profile', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderEdit();
      await type('Name', 'Changed');
      await press(screen.getByRole('button', { name: 'Back to Profile' }));
      expect(screen.getByRole('heading', { name: EDIT_PROFILE_COPY.discardTitle })).toBeTruthy();
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.discard }));
      expect(mockRouter.back).toHaveBeenCalled();
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('edit');
    });

    it('the swipe-back gesture is on while nothing changed', async () => {
      await renderEdit();
      expect(mockStackOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
    });
  });

  describe('guests and no session (6.3-G)', () => {
    it('guest: a Sign in card, no form, no Save; nothing read', async () => {
      useAuthStore.setState({ session: guest, status: 'ready' });
      await renderEdit({ waitForForm: false });
      expect(screen.getByTestId('edit-profile-guest-card')).toBeTruthy();
      expect(screen.getByRole('heading', { name: EDIT_PROFILE_COPY.guestTitle })).toBeTruthy();
      expect(screen.queryByTestId('edit-profile-form')).toBeNull();
      expect(screen.queryByRole('button', { name: EDIT_PROFILE_COPY.save })).toBeNull();
      await flush();
      expect(fake.state.calls).toEqual([]);
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.signIn }));
      expect(mockRouter.push).toHaveBeenCalledWith(signInFromEditProfileHref);
    });

    it('no session: the same card', async () => {
      useAuthStore.setState({ session: null, status: 'ready' });
      await renderEdit({ waitForForm: false });
      expect(screen.getByTestId('edit-profile-guest-card')).toBeTruthy();
    });

    it('guest Back: focus goes to Profile’s Sign in', async () => {
      useAuthStore.setState({ session: guest, status: 'ready' });
      await renderEdit({ waitForForm: false });
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.back }));
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('signIn');
    });

    it('session restoring: the skeleton', async () => {
      useAuthStore.setState({ session: null, status: 'restoring' });
      await renderEdit({ waitForForm: false });
      expect(screen.getByTestId('edit-profile-skeleton')).toBeTruthy();
    });
  });

  describe('focus', () => {
    it('the heading on open; Sign in after coming back from it', async () => {
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      useAuthStore.setState({ session: guest, status: 'ready' });
      await renderEdit({ waitForForm: false });
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      const headingNode = focus.mock.calls[0][0];
      await press(screen.getByRole('button', { name: EDIT_PROFILE_COPY.signIn }));
      await screen.unmount();

      focus.mockClear();
      await renderEdit({ waitForForm: false });
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      // Compared by identity only: printing a host node runs out of memory.
      const returned = focus.mock.calls[0][0];
      expect(returned !== headingNode && returned !== null).toBe(true);
      focus.mockRestore();
    });
  });
});
