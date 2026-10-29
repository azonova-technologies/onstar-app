import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { SETTINGS_DEFAULTS } from '@/constants/settings';
import { STORAGE_KEYS } from '@/constants/storage-keys';
import { parseSettings } from '@/features/settings/settings';
import type { AppSettings, SettingKey } from '@/types/settings';

type SettingsState = {
  /** What every screen shows and uses now (the Player reads `autoplayNext` from here). */
  values: AppSettings;
  /** Fields with a profile save in flight; a profile read doesn't overwrite them (6.2-P). Not stored. */
  saving: Partial<Record<SettingKey, true>>;
  set: (patch: Partial<AppSettings>) => void;
  setSaving: (key: SettingKey, saving: boolean) => void;
  /** Values read from the profile, except fields the viewer is changing right now. */
  applyRemote: (remote: AppSettings) => void;
};

/**
 * Settings on this device (6.2-A): the last values saved, so the Player has them at once, offline
 * and with no session. The profile is the source when signed in; `useSettingsSync` fills this from it.
 */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      values: { ...SETTINGS_DEFAULTS },
      saving: {},
      set: (patch) => set((state) => ({ values: { ...state.values, ...patch } })),
      setSaving: (key, saving) =>
        set((state) => {
          const { [key]: _previous, ...rest } = state.saving;
          return { saving: saving ? { ...rest, [key]: true } : rest };
        }),
      applyRemote: (remote) =>
        set((state) => {
          const next = { ...state.values };
          (Object.keys(remote) as SettingKey[]).forEach((key) => {
            if (!state.saving[key]) Object.assign(next, { [key]: remote[key] });
          });
          return { values: next };
        }),
    }),
    {
      name: STORAGE_KEYS.settings,
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (state) => ({ values: state.values }),
      // Anything stored by an older or newer app version is read field by field.
      merge: (persisted, current) => ({
        ...current,
        values: parseSettings((persisted as { values?: unknown } | undefined)?.values),
      }),
    },
  ),
);
