import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import {
  GENRES,
  LANGUAGES,
  SAVE_ERROR_REDIRECT_DELAY_MS,
  TASTE_PICKER_COPY,
} from '@/constants/taste-picker';
import { savePreferences } from '@/features/taste-picker/save-preferences-action';
import { TastePickerScreen } from '@/features/taste-picker/TastePickerScreen';
import { createQueryClient } from '@/lib/query-client';
import { profilePreferencesQueryKey } from '@/lib/profile-preferences';
import type { SavedTastePreferences, TastePreferences } from '@/types/taste-picker';

const mockRouter = { replace: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/taste-picker/save-preferences-action', () => ({ savePreferences: jest.fn() }));

const save = jest.mocked(savePreferences);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

/** Production client, minus the 5-minute GC timers that would keep Jest alive (setQueryData creates a query). */
function createTestQueryClient() {
  const client = createQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({
    queries: { ...defaults.queries, gcTime: Infinity },
    mutations: { ...defaults.mutations, gcTime: Infinity },
  });
  return client;
}

let queryClient = createTestQueryClient();

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <TastePickerScreen />
    </QueryClientProvider>,
  );
}

const chip = (label: string) => screen.getByRole('checkbox', { name: label });
const continueButton = () => screen.getByRole('button', { name: TASTE_PICKER_COPY.continue });

async function pickGenres(labels: readonly string[]) {
  for (const label of labels) await fireEvent.press(chip(label));
}

const saved = (preferences: TastePreferences): SavedTastePreferences => ({ userId: 'user-1', preferences });

describe('TastePickerScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = createTestQueryClient();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the wireframe 1.5 layout', async () => {
    await renderScreen();

    expect(screen.getByRole('heading', { name: TASTE_PICKER_COPY.title })).toBeTruthy();
    expect(screen.getByText(TASTE_PICKER_COPY.subtitle)).toBeTruthy();
    expect(screen.getByRole('heading', { name: TASTE_PICKER_COPY.languagesLabel })).toBeTruthy();
    expect(screen.getByRole('button', { name: TASTE_PICKER_COPY.skip })).toBeEnabled();
    for (const { label } of [...GENRES, ...LANGUAGES]) expect(chip(label)).toBeTruthy();
    expect(screen.getAllByRole('checkbox')).toHaveLength(GENRES.length + LANGUAGES.length);
    expect(continueButton()).toBeTruthy();
  });

  it('starts with no genres and Hindi + English selected', async () => {
    await renderScreen();

    for (const { label } of GENRES) expect(chip(label)).not.toBeChecked();
    expect(chip('Hindi')).toBeChecked();
    expect(chip('English')).toBeChecked();
    expect(chip('Tamil')).not.toBeChecked();
  });

  it('toggles a chip on and off', async () => {
    await renderScreen();

    await fireEvent.press(chip('Romance'));
    expect(chip('Romance')).toBeChecked();

    await fireEvent.press(chip('Romance'));
    expect(chip('Romance')).not.toBeChecked();

    await fireEvent.press(chip('Hindi'));
    expect(chip('Hindi')).not.toBeChecked();
  });

  it('keeps Continue disabled until 3 genres are picked', async () => {
    await renderScreen();
    expect(continueButton()).toBeDisabled();

    await pickGenres(['Romance', 'Revenge']);
    // Languages don't count towards the minimum.
    await fireEvent.press(chip('Tamil'));
    expect(continueButton()).toBeDisabled();

    await fireEvent.press(continueButton());
    expect(save).not.toHaveBeenCalled();
  });

  it('enables Continue once 3 genres are picked', async () => {
    await renderScreen();

    await pickGenres(['Romance', 'Revenge', 'Thriller']);

    expect(continueButton()).toBeEnabled();
  });

  it('saves genres and languages in catalogue order, then replaces with Home', async () => {
    const pending = deferred<SavedTastePreferences>();
    save.mockReturnValue(pending.promise);
    await renderScreen();

    await pickGenres(['Thriller', 'Romance', 'Revenge']);
    await fireEvent.press(chip('Tamil'));
    await fireEvent.press(continueButton());

    const expected: TastePreferences = {
      genres: ['romance', 'revenge', 'thriller'],
      languages: ['hindi', 'english', 'tamil'],
    };
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toEqual(expected);

    const busyButton = await screen.findByRole('button', { name: TASTE_PICKER_COPY.saving });
    expect(busyButton).toBeDisabled();
    expect(busyButton).toBeBusy();
    expect(screen.getByRole('button', { name: TASTE_PICKER_COPY.skip })).toBeDisabled();
    expect(chip('Family')).toBeDisabled();

    await act(async () => pending.resolve(saved(expected)));

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home));
    expect(queryClient.getQueryData(profilePreferencesQueryKey('user-1'))).toEqual(expected);
  });

  it('starts only one save on a double tap', async () => {
    save.mockReturnValue(deferred<SavedTastePreferences>().promise);
    await renderScreen();
    await pickGenres(['Romance', 'Revenge', 'Thriller']);

    // A double tap hits the same element. Looking it up again by name was flaky: TanStack's
    // batched "pending" update could land between the presses and rename it "Saving…".
    const button = continueButton();
    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(save).toHaveBeenCalledTimes(1);
    // Let TanStack's batched pending update land inside the test.
    expect(await screen.findByRole('button', { name: TASTE_PICKER_COPY.saving })).toBeDisabled();
  });

  it('shows the error on a failed save, then still goes Home', async () => {
    jest.useFakeTimers();
    save.mockRejectedValue(new Error('column "genres" does not exist'));
    await renderScreen();
    await pickGenres(['Romance', 'Revenge', 'Thriller']);

    await fireEvent.press(continueButton());

    expect(await screen.findByText(TASTE_PICKER_COPY.saveError)).toBeTruthy();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(continueButton()).toBeDisabled();

    await act(async () => {
      jest.advanceTimersByTime(SAVE_ERROR_REDIRECT_DELAY_MS);
    });

    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home);
  });

  it('Skip goes Home without saving', async () => {
    await renderScreen();
    await pickGenres(['Romance', 'Revenge', 'Thriller']);

    await fireEvent.press(screen.getByRole('button', { name: TASTE_PICKER_COPY.skip }));

    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home);
    expect(save).not.toHaveBeenCalled();
  });

  it('names both chip groups for screen readers', async () => {
    await renderScreen();

    expect(screen.getByLabelText(TASTE_PICKER_COPY.genresGroupLabel)).toBeTruthy();
    expect(screen.getByLabelText(TASTE_PICKER_COPY.languagesLabel)).toBeTruthy();
  });
});
