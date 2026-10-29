import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { TASTE_PICKER_COPY } from '@/constants/taste-picker';
import { saveLanguagePreferences, savePreferences } from '@/features/taste-picker/save-preferences-action';
import { fetchPreferences, profilePreferencesQueryKey } from '@/lib/profile-preferences';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import TastePickerRoute from '../../app/taste-picker';

const mockRouter = { replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };
const mockParams: { mode?: string; section?: string } = { mode: 'edit', section: 'languages' };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/taste-picker/save-preferences-action', () => ({
  savePreferences: jest.fn(),
  saveLanguagePreferences: jest.fn(),
}));
jest.mock('@/lib/profile-preferences', () => ({
  ...jest.requireActual<typeof import('@/lib/profile-preferences')>('@/lib/profile-preferences'),
  fetchPreferences: jest.fn(),
}));

const saveLanguages = jest.mocked(saveLanguagePreferences);
const saveAll = jest.mocked(savePreferences);
const USER_ID = 'user-1';
const SAVED = { genres: ['romance', 'family', 'comedy'] as const, languages: ['hindi', 'english'] as const };
let queryClient = createQueryClient();

async function renderRoute() {
  await render(
    <QueryClientProvider client={queryClient}>
      <TastePickerRoute />
    </QueryClientProvider>,
  );
}

const chip = (label: string) => screen.getByRole('checkbox', { name: label });
const saveButton = () => screen.getByRole('button', { name: TASTE_PICKER_COPY.save });

describe('Taste picker, languages only (6.2-H)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    mockParams.mode = 'edit';
    mockParams.section = 'languages';
    queryClient = createQueryClient();
    queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } });
    useAuthStore.setState({ session: { user: { id: USER_ID } } as unknown as Session, status: 'ready' });
    jest.mocked(fetchPreferences).mockResolvedValue({ genres: [...SAVED.genres], languages: [...SAVED.languages] });
    queryClient.setQueryData(profilePreferencesQueryKey(USER_ID), { genres: [...SAVED.genres], languages: [...SAVED.languages] });
  });

  afterEach(() => queryClient.clear());

  it('shows only the languages, titled "Content languages", with Back and Save', async () => {
    await renderRoute();
    expect(screen.getByRole('heading', { name: TASTE_PICKER_COPY.languagesTitle })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Romance' })).toBeNull();
    expect(chip('Hindi')).toBeTruthy();
    expect(screen.getByRole('button', { name: TASTE_PICKER_COPY.back })).toBeTruthy();
    expect(saveButton()).toBeTruthy();
  });

  it('Save writes only the languages, keeps the cached genres and returns', async () => {
    saveLanguages.mockImplementation(async (languages) => ({ userId: USER_ID, languages }));
    await renderRoute();
    await fireEvent.press(chip('Tamil'));
    await fireEvent.press(saveButton());

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(saveLanguages.mock.calls[0][0]).toEqual(['hindi', 'english', 'tamil']);
    expect(saveAll).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(profilePreferencesQueryKey(USER_ID))).toEqual({
      genres: [...SAVED.genres],
      languages: ['hindi', 'english', 'tamil'],
    });
  });

  it('none picked is allowed ("All languages")', async () => {
    saveLanguages.mockImplementation(async (languages) => ({ userId: USER_ID, languages }));
    await renderRoute();
    await fireEvent.press(chip('Hindi'));
    await fireEvent.press(chip('English'));
    await fireEvent.press(saveButton());
    await waitFor(() => expect(saveLanguages.mock.calls[0]?.[0]).toEqual([]));
  });

  it('a failed save stays with a message and can be retried', async () => {
    saveLanguages.mockRejectedValueOnce(new Error('offline'));
    await renderRoute();
    await fireEvent.press(saveButton());
    expect(await screen.findByText(TASTE_PICKER_COPY.editSaveError)).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();

    saveLanguages.mockImplementation(async (languages) => ({ userId: USER_ID, languages }));
    await fireEvent.press(saveButton());
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
  });

  it('Back with nothing behind goes to Settings', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    await renderRoute();
    await fireEvent.press(screen.getByRole('button', { name: TASTE_PICKER_COPY.back }));
    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.settings);
  });

  it('section=languages without edit mode is first launch, unchanged', async () => {
    mockParams.mode = undefined;
    await renderRoute();
    expect(screen.getByRole('heading', { name: TASTE_PICKER_COPY.title })).toBeTruthy();
    expect(chip('Romance')).toBeTruthy();
  });
});
