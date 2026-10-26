import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { addRecentSearch, removeRecentSearch, useRecentSearchesStore } from '@/features/search/use-recent-searches';

describe('recent-search rules', () => {
  it('adds newest first, trimmed and single-spaced', () => {
    expect(addRecentSearch(['revenge'], '  ceo   romance ')).toEqual(['ceo romance', 'revenge']);
  });

  it('ignores empty queries', () => {
    expect(addRecentSearch(['revenge'], '   ')).toEqual(['revenge']);
    expect(addRecentSearch(['revenge'], '?!')).toEqual(['revenge']);
  });

  it('moves a repeat to the front instead of duplicating it (case and accents ignored)', () => {
    expect(addRecentSearch(['revenge', 'Café', 'naagin'], 'CAFE')).toEqual(['CAFE', 'revenge', 'naagin']);
  });

  it('keeps at most 8 by default', () => {
    const full = Array.from({ length: 8 }, (_, index) => `q${index}`);
    const next = addRecentSearch(full, 'new');
    expect(next).toHaveLength(8);
    expect(next[0]).toBe('new');
    expect(next).not.toContain('q7');
  });

  it('removes one entry whatever its spelling', () => {
    expect(removeRecentSearch(['Revenge', 'naagin'], 'revenge')).toEqual(['naagin']);
  });
});

describe('useRecentSearchesStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useRecentSearchesStore.setState({ items: [] });
  });

  it('adds, removes and clears', () => {
    const { add, remove, clear } = useRecentSearchesStore.getState();
    add('revenge');
    add('naagin');
    expect(useRecentSearchesStore.getState().items).toEqual(['naagin', 'revenge']);

    remove('revenge');
    expect(useRecentSearchesStore.getState().items).toEqual(['naagin']);

    clear();
    expect(useRecentSearchesStore.getState().items).toEqual([]);
  });

  it('saves to the device', async () => {
    useRecentSearchesStore.getState().add('cold case');
    // The persist middleware writes asynchronously.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const saved = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.recentSearches)) ?? '{}');
    expect(saved.state.items).toEqual(['cold case']);
  });

  it('restores what was saved', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.recentSearches, JSON.stringify({ state: { items: ['saas bahu'] }, version: 0 }));
    await useRecentSearchesStore.persist.rehydrate();
    expect(useRecentSearchesStore.getState().items).toEqual(['saas bahu']);
  });
});
