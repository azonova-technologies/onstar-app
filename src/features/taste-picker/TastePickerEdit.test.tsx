import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { TASTE_PICKER_COPY } from '@/constants/taste-picker';
import { savePreferences } from '@/features/taste-picker/save-preferences-action';
import { fetchPreferences, profilePreferencesQueryKey } from '@/lib/profile-preferences';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import type { Session } from '@supabase/supabase-js';
import TastePickerRoute from '../../app/taste-picker';

const mockRouter = { replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };
const mockParams: { mode?: string } = { mode: 'edit' };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/taste-picker/save-preferences-action', () => ({ savePreferences: jest.fn() }));
jest.mock('@/lib/profile-preferences', () => ({
  ...jest.requireActual<typeof import('@/lib/profile-preferences')>('@/lib/profile-preferences'),
  fetchPreferences: jest.fn(),
}));

const save = jest.mocked(savePreferences);
const fetchSaved = jest.mocked(fetchPreferences);
const USER_ID = 'user-1';
const SAVED = { genres: ['romance', 'family', 'comedy'] as const, languages: ['tamil'] as const };

let queryClient = createQueryClient();

async function renderRoute() {
  await render(
    <QueryClientProvider client={queryClient}>
      <TastePickerRoute />
    </QueryClientProvider>,
  );
}

const chip = (label: string) => screen.getByRole('checkbox', { name: label });
const isChecked = (label: string) => {
  const node = chip(label);
  return node.props['aria-checked'] ?? node.props.accessibilityState?.checked;
};
const saveButton = () => screen.getByRole('button', { name: TASTE_PICKER_COPY.save });

describe('Taste picker in edit mode (6.1-C)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
    mockParams.mode = 'edit';
    queryClient = createQueryClient();
    queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } });
    useAuthStore.setState({ session: { user: { id: USER_ID } } as unknown as Session, status: 'ready' });
    fetchSaved.mockResolvedValue({ genres: [...SAVED.genres], languages: [...SAVED.languages] });
    queryClient.setQueryData(profilePreferencesQueryKey(USER_ID), { genres: [...SAVED.genres], languages: [...SAVED.languages] });
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('starts from the saved picks, with Back instead of Skip and Save instead of Continue', async () => {
    await renderRoute();
    expect(isChecked('Romance')).toBe(true);
    expect(isChecked('Thriller')).toBe(false);
    expect(isChecked('Tamil')).toBe(true);
    expect(isChecked('Hindi')).toBe(false);
    expect(screen.getByRole('button', { name: TASTE_PICKER_COPY.back })).toBeTruthy();
    expect(screen.queryByRole('button', { name: TASTE_PICKER_COPY.skip })).toBeNull();
    expect(screen.queryByRole('button', { name: TASTE_PICKER_COPY.continue })).toBeNull();
    expect(saveButton()).toBeTruthy();
  });

  it('Save writes the picks, updates Profile’s value and returns', async () => {
    save.mockImplementation(async (preferences) => ({ userId: USER_ID, preferences }));
    await renderRoute();
    await fireEvent.press(chip('Hindi'));
    await fireEvent.press(saveButton());
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(save.mock.calls[0]?.[0]).toEqual({ genres: ['romance', 'family', 'comedy'], languages: ['hindi', 'tamil'] });
    expect(queryClient.getQueryData(profilePreferencesQueryKey(USER_ID))).toEqual({
      genres: ['romance', 'family', 'comedy'],
      languages: ['hindi', 'tamil'],
    });
    expect(mockRouter.replace).not.toHaveBeenCalledWith(ROUTES.home);
  });

  it('a failed save stays, says so, and can be retried', async () => {
    save.mockRejectedValueOnce(new Error('offline'));
    save.mockImplementationOnce(async (preferences) => ({ userId: USER_ID, preferences }));
    await renderRoute();
    await fireEvent.press(saveButton());
    expect(await screen.findByText(TASTE_PICKER_COPY.editSaveError)).toBeTruthy();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    await fireEvent.press(saveButton());
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('Back leaves without saving; opened by URL it lands on Profile', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    await renderRoute();
    await fireEvent.press(screen.getByRole('button', { name: TASTE_PICKER_COPY.back }));
    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile);
    expect(save).not.toHaveBeenCalled();
  });

  it('waits for the saved picks before drawing the chips', async () => {
    queryClient.removeQueries();
    let resolveFetch!: () => void;
    fetchSaved.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = () => resolve({ genres: ['thriller'], languages: ['bengali'] });
        }),
    );
    await renderRoute();
    expect(screen.getByLabelText(TASTE_PICKER_COPY.loadingSaved)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Romance' })).toBeNull();
    resolveFetch();
    await waitFor(() => expect(isChecked('Thriller')).toBe(true));
    expect(isChecked('Bengali')).toBe(true);
  });

  it('without `mode=edit` the route is the first-launch picker', async () => {
    delete mockParams.mode;
    await renderRoute();
    expect(screen.getByRole('button', { name: TASTE_PICKER_COPY.skip })).toBeTruthy();
    expect(screen.getByRole('button', { name: TASTE_PICKER_COPY.continue })).toBeTruthy();
    expect(isChecked('Hindi')).toBe(true);
    expect(isChecked('Romance')).toBe(false);
  });
});
