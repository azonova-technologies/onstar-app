import AsyncStorage from '@react-native-async-storage/async-storage';

import { SETTINGS_DEFAULTS } from '@/constants/settings';
import { STORAGE_KEYS } from '@/constants/storage-keys';
import { useSettingsStore } from '@/features/settings/settings-store';

describe('useSettingsStore (onstar.settings, 6.2-A)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useSettingsStore.setState({ values: { ...SETTINGS_DEFAULTS }, saving: {} });
  });

  it('starts from the defaults and merges changes', () => {
    useSettingsStore.getState().set({ dataSaver: true });
    expect(useSettingsStore.getState().values).toEqual({ ...SETTINGS_DEFAULTS, dataSaver: true });
  });

  it('applies profile values except for fields being saved (6.2-P)', () => {
    const store = useSettingsStore.getState();
    store.set({ autoplayNext: false });
    store.setSaving('autoplayNext', true);
    store.applyRemote({ ...SETTINGS_DEFAULTS, autoplayNext: true, notifyRewards: false });

    expect(useSettingsStore.getState().values.autoplayNext).toBe(false);
    expect(useSettingsStore.getState().values.notifyRewards).toBe(false);

    useSettingsStore.getState().setSaving('autoplayNext', false);
    expect(useSettingsStore.getState().saving).toEqual({});
  });

  it('stores only the values under onstar.settings', async () => {
    useSettingsStore.getState().setSaving('dataSaver', true);
    useSettingsStore.getState().set({ videoQuality: '720p' });

    const raw = await AsyncStorage.getItem(STORAGE_KEYS.settings);
    expect(JSON.parse(raw ?? '{}').state).toEqual({ values: { ...SETTINGS_DEFAULTS, videoQuality: '720p' } });
  });

  it('reads stored data field by field (unknown values fall back)', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ state: { values: { autoplayNext: false, videoQuality: '8k' } }, version: 1 }),
    );
    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().values).toEqual({ ...SETTINGS_DEFAULTS, autoplayNext: false });
  });
});
