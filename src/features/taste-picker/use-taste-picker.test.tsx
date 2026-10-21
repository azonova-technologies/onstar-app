import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { GENRES } from '@/constants/taste-picker';
import {
  hasMinimumGenres,
  inCatalogueOrder,
  toggleSelection,
  useTastePicker,
} from '@/features/taste-picker/use-taste-picker';
import { createQueryClient } from '@/lib/query-client';

jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/taste-picker/save-preferences-action', () => ({ savePreferences: jest.fn() }));

describe('selection helpers', () => {
  it('toggleSelection adds a missing id and removes a present one', () => {
    expect(toggleSelection(['romance'], 'family')).toEqual(['romance', 'family']);
    expect(toggleSelection(['romance', 'family'], 'romance')).toEqual(['family']);
  });

  it('hasMinimumGenres needs at least 3', () => {
    expect(hasMinimumGenres([])).toBe(false);
    expect(hasMinimumGenres(['romance', 'family'])).toBe(false);
    expect(hasMinimumGenres(['romance', 'family', 'crime'])).toBe(true);
    expect(hasMinimumGenres(['romance', 'family', 'crime', 'comedy'])).toBe(true);
  });

  it('inCatalogueOrder sorts by the wireframe order', () => {
    expect(inCatalogueOrder(GENRES, ['historical', 'romance', 'crime'])).toEqual(['romance', 'crime', 'historical']);
  });
});

describe('useTastePicker', () => {
  function wrapper({ children }: { children: ReactNode }) {
    const client = createQueryClient();
    client.setDefaultOptions({ mutations: { retry: false, gcTime: Infinity } });
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }

  it('toggles genres and only allows Continue from 3 genres', async () => {
    const { result } = await renderHook(useTastePicker, { wrapper });
    expect(result.current.canContinue).toBe(false);

    await act(async () => {
      result.current.toggleGenre('romance');
      result.current.toggleGenre('revenge');
    });
    expect(result.current.selectedGenres).toEqual(['romance', 'revenge']);
    expect(result.current.canContinue).toBe(false);

    await act(async () => result.current.toggleGenre('family'));
    expect(result.current.canContinue).toBe(true);

    await act(async () => result.current.toggleGenre('revenge'));
    expect(result.current.selectedGenres).toEqual(['romance', 'family']);
    expect(result.current.canContinue).toBe(false);
  });

  it('pre-selects Hindi and English and toggles languages independently', async () => {
    const { result } = await renderHook(useTastePicker, { wrapper });
    expect(result.current.selectedLanguages).toEqual(['hindi', 'english']);

    await act(async () => result.current.toggleLanguage('english'));
    await act(async () => result.current.toggleLanguage('tamil'));

    expect(result.current.selectedLanguages).toEqual(['hindi', 'tamil']);
    expect(result.current.selectedGenres).toEqual([]);
  });

  it('starts idle with no error', async () => {
    const { result } = await renderHook(useTastePicker, { wrapper });

    expect(result.current.isSaving).toBe(false);
    expect(result.current.isLocked).toBe(false);
    expect(result.current.errorMessage).toBeNull();
  });
});
