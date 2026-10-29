import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ROUTES } from '@/constants/routes';
import {
  DEFAULT_LANGUAGE_IDS,
  GENRES,
  LANGUAGES,
  MIN_GENRE_SELECTION,
  SAVE_ERROR_REDIRECT_DELAY_MS,
  TASTE_PICKER_COPY,
} from '@/constants/taste-picker';
import { useSavePreferences } from '@/features/taste-picker/use-save-preferences';
import type { GenreId, LanguageId, TasteOption, TastePickerOptions, TastePickerState } from '@/types/taste-picker';

export function toggleSelection<Id extends string>(selected: readonly Id[], id: Id): Id[] {
  return selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
}

export function hasMinimumGenres(genres: readonly GenreId[]): boolean {
  return genres.length >= MIN_GENRE_SELECTION;
}

/** Saved in catalogue order, not tap order, so Home rails come out in a stable order. */
export function inCatalogueOrder<Id extends string>(options: readonly TasteOption<Id>[], selected: readonly Id[]): Id[] {
  return options.filter((option) => selected.includes(option.id)).map((option) => option.id);
}

export function useTastePicker({ mode = 'onboarding', initial }: TastePickerOptions = {}): TastePickerState {
  const router = useRouter();
  const save = useSavePreferences();
  const isEdit = mode === 'edit';
  const [selectedGenres, setSelectedGenres] = useState<readonly GenreId[]>(initial?.genres ?? []);
  const [selectedLanguages, setSelectedLanguages] = useState<readonly LanguageId[]>(
    initial?.languages ?? DEFAULT_LANGUAGE_IDS,
  );
  // Mutation state only updates on the next render; this blocks a double-tap inside one frame.
  const hasSubmittedRef = useRef(false);

  // Replace, not push: Back from Home must not reopen the picker.
  const goHome = useCallback(() => router.replace(ROUTES.home), [router]);
  // Edit mode: back to Profile (or Profile when opened by URL with nothing behind).
  const goBack = useCallback(
    () => (router.canGoBack() ? router.back() : router.replace(ROUTES.profile)),
    [router],
  );
  const leave = isEdit ? goBack : goHome;

  // Preferences are optional: after a failed save, show the message briefly, then go Home anyway.
  // Cleared on unmount (e.g. the user taps Skip meanwhile).
  // Edit mode stays put instead, so the viewer can try again.
  useEffect(() => {
    if (!save.isError || isEdit) return;
    const timer = setTimeout(goHome, SAVE_ERROR_REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [save.isError, isEdit, goHome]);

  const isLocked = save.isPending || save.isSuccess || (save.isError && !isEdit);
  const canContinue = hasMinimumGenres(selectedGenres) && !isLocked;

  const submit = () => {
    if (!canContinue || hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    save.mutate(
      {
        genres: inCatalogueOrder(GENRES, selectedGenres),
        languages: inCatalogueOrder(LANGUAGES, selectedLanguages),
      },
      {
        onSuccess: leave,
        onError: () => {
          // Edit mode can retry after a failure; onboarding moves on to Home.
          if (isEdit) hasSubmittedRef.current = false;
        },
      },
    );
  };

  return {
    selectedGenres,
    selectedLanguages,
    toggleGenre: (id) => setSelectedGenres((current) => toggleSelection(current, id)),
    toggleLanguage: (id) => setSelectedLanguages((current) => toggleSelection(current, id)),
    canContinue,
    isSaving: save.isPending,
    isLocked,
    errorMessage: save.isError ? (isEdit ? TASTE_PICKER_COPY.editSaveError : TASTE_PICKER_COPY.saveError) : null,
    submit,
    skip: leave,
    isEdit,
  };
}
