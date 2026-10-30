import type { Session } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { AppTopNav } from '@/components/AppTopNav';
import { EDIT_PROFILE_COPY } from '@/constants/edit-profile';
import { FEEDBACK_COPY } from '@/constants/feedback';
import { ROUTES } from '@/constants/routes';
import { profileDetailsQueryKey } from '@/features/edit-profile/profile-details-actions';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { ProfileAvatarProvider } from '@/features/profile/ProfileAvatarProvider';
import { returnToProfile } from '@/features/profile/use-profile';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { profilePreferencesQueryKey } from '@/lib/profile-preferences';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import type { ProfileDetails } from '@/types/edit-profile';

const mockRouter = { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => effect(), [effect]),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
// Reads that reach Supabase fail (no client): Google's values are the fallback.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn(() => ({ isWide: false, contentWidth: 375 })) }));

const USER_ID = 'user-1';
const google = {
  user: {
    id: USER_ID,
    is_anonymous: false,
    email: 'priya@gmail.com',
    user_metadata: { full_name: 'Priya Sharma', avatar_url: 'https://lh3.googleusercontent.com/a/p' },
  },
} as unknown as Session;
const OUR_PHOTO = 'https://demo.supabase.co/storage/v1/object/public/avatars/user-1/2.jpg';

let client: QueryClient = createQueryClient();
const setDetails = (details: ProfileDetails) => client.setQueryData(profileDetailsQueryKey(USER_ID), details);
const wrap = (node: React.ReactNode) => (
  <QueryClientProvider client={client}>
    <ProfileAvatarProvider>{node}</ProfileAvatarProvider>
  </QueryClientProvider>
);
/** expo-image's test double keeps `source` as an array. */
const sourceOf = (testID: string) => [screen.getByTestId(testID, { includeHiddenElements: true }).props.source].flat()[0];

describe('Profile and the top bar after Edit profile (6.3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    client.setQueryData(profilePreferencesQueryKey(USER_ID), { genres: [], languages: [] });
    useAuthStore.setState({ session: google, status: 'ready' });
    jest.mocked(useLayoutMetrics).mockReturnValue({ isWide: false, contentWidth: 375 });
  });

  afterEach(async () => {
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    client.clear();
  });

  it('Profile shows the saved name and photo instead of Google’s', async () => {
    setDetails({ displayName: 'Pri', contactEmail: 'bills@example.com', avatarUrl: OUR_PHOTO });
    await render(wrap(<ProfileScreen />));
    expect(screen.getByTestId('profile-name')).toHaveTextContent('Pri');
    // The second line stays the sign-in email (6.1-A), not the receipts email.
    expect(screen.getByTestId('profile-email')).toHaveTextContent('priya@gmail.com');
    expect(sourceOf('profile-photo-image')).toEqual({ uri: OUR_PHOTO });
  });

  it('a saved change shows at once: the cache update re-draws Profile', async () => {
    setDetails({ displayName: null, contactEmail: null, avatarUrl: null });
    await render(wrap(<ProfileScreen />));
    expect(screen.getByTestId('profile-name')).toHaveTextContent('Priya Sharma');
    await act(async () => setDetails({ displayName: 'Priya S', contactEmail: null, avatarUrl: '' }));
    // TanStack Query hands cache updates to React on a timer: wait for the re-draw.
    await waitFor(() => expect(screen.getByTestId('profile-name')).toHaveTextContent(/^Priya S$/));
    expect(screen.getByTestId('profile-initials', { includeHiddenElements: true })).toBeTruthy();
  });

  it('the profile row can’t be read: Google’s name and photo', async () => {
    await render(wrap(<ProfileScreen />));
    await waitFor(() => expect(client.getQueryState(profileDetailsQueryKey(USER_ID))?.status).toBe('error'));
    expect(screen.getByTestId('profile-name')).toHaveTextContent('Priya Sharma');
    expect(sourceOf('profile-photo-image')).toEqual({ uri: 'https://lh3.googleusercontent.com/a/p' });
  });

  it('Edit opens Edit profile; back from a save: "Profile saved" shown once and focus on Edit', async () => {
    setDetails({ displayName: 'Pri', contactEmail: null, avatarUrl: null });
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
    await render(wrap(<ProfileScreen />));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
    expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.editProfile);
    await screen.unmount();

    returnToProfile('edit', EDIT_PROFILE_COPY.saved);
    await render(wrap(<ProfileScreen />));
    expect(screen.getByTestId('toast-live-region')).toHaveTextContent(EDIT_PROFILE_COPY.saved);
    expect(screen.getByTestId('toast', { includeHiddenElements: true })).toHaveTextContent(EDIT_PROFILE_COPY.saved);
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    // Profile moves focus only on a return (6.1-M), so this one focus call is the Edit target.
    // Checked without printing: a host node in a failure message runs Jest out of memory.
    expect(focus.mock.calls[0][0] !== null && focus.mock.calls[0][0] !== undefined).toBe(true);
    await screen.unmount();

    // Used once: the next visit has no message.
    await render(wrap(<ProfileScreen />));
    expect(screen.getByTestId('toast-live-region')).toHaveTextContent('');
    focus.mockRestore();
  });

  it('back from Feedback (6.4-K): "Thanks for your feedback" shown once and focus on the Feedback row', async () => {
    setDetails({ displayName: 'Pri', contactEmail: null, avatarUrl: null });
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
    await render(wrap(<ProfileScreen />));
    await fireEvent.press(screen.getByTestId('profile-row-feedback'));
    expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.feedback);
    await screen.unmount();

    returnToProfile('feedback', FEEDBACK_COPY.thanks);
    await render(wrap(<ProfileScreen />));
    expect(screen.getByTestId('toast-live-region')).toHaveTextContent('Thanks for your feedback');
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    // The one focus move on a return goes to the Feedback row (compared by testID, never printed).
    expect((focus.mock.calls[0][0] as unknown as { props?: { testID?: string } }).props?.testID === 'profile-row-feedback').toBe(true);
    await screen.unmount();

    await render(wrap(<ProfileScreen />));
    expect(screen.getByTestId('toast-live-region')).toHaveTextContent('');
    focus.mockRestore();
  });

  describe('desktop top-bar avatar (6.3-P)', () => {
    it('our photo', async () => {
      setDetails({ displayName: 'Pri', contactEmail: null, avatarUrl: OUR_PHOTO });
      await render(wrap(<AppTopNav active="profile" topInset={0} />));
      expect(sourceOf('top-nav-avatar-photo')).toEqual({ uri: OUR_PHOTO });
      expect(screen.getByRole('button', { name: 'Profile' })).toBeTruthy();
    });

    it('initials after Remove photo', async () => {
      setDetails({ displayName: 'Priya Sharma', contactEmail: null, avatarUrl: '' });
      await render(wrap(<AppTopNav active="profile" topInset={0} />));
      expect(screen.getByTestId('top-nav-avatar-initials', { includeHiddenElements: true })).toHaveTextContent('PS');
    });

    it('guests keep the person icon; nothing is read for them', async () => {
      useAuthStore.setState({ session: { user: { id: 'g', is_anonymous: true } } as unknown as Session, status: 'ready' });
      await render(wrap(<AppTopNav active="home" topInset={0} />));
      expect(screen.queryByTestId('top-nav-avatar-photo', { includeHiddenElements: true })).toBeNull();
      expect(screen.queryByTestId('top-nav-avatar-initials', { includeHiddenElements: true })).toBeNull();
      expect(client.getQueryCache().findAll({ queryKey: ['profile-details'] }).every((query) => query.state.fetchStatus === 'idle')).toBe(true);
    });

    it('without the provider (older screen tests): the icon, no crash', async () => {
      await render(<AppTopNav active="home" topInset={0} />);
      expect(screen.queryByTestId('top-nav-avatar-photo', { includeHiddenElements: true })).toBeNull();
      expect(screen.getByRole('button', { name: 'Profile' })).toBeTruthy();
    });
  });
});
