import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { profileSettingsQueryKey, saveProfileSetting } from '@/features/settings/settings-actions';
import { useSettingsStore } from '@/features/settings/settings-store';
import { useAuthStore } from '@/store/auth';
import type { AppSettings, SettingKey } from '@/types/settings';

type Value = AppSettings[SettingKey];

type SaveSettingOptions = {
  /** A profile save failed and the value went back (fixed rule: revert and say so). */
  onFailed: (key: SettingKey) => void;
};

/**
 * Instant save, no Save button (6.2 fixed rule). The new value shows at once; with a session it is
 * written to the profile, one write per field at a time. Taps during a write queue the latest value
 * only. A failure puts back the last value the profile accepted. Without a session it stays on the device.
 */
export function useSaveSetting({ onFailed }: SaveSettingOptions) {
  const queryClient = useQueryClient();
  const failed = useRef(onFailed);
  useEffect(() => {
    failed.current = onFailed;
  });
  /** The last value the profile accepted, per field, while a round of writes is going on. */
  const confirmed = useRef(new Map<SettingKey, Value>());
  const inFlight = useRef(new Set<SettingKey>());
  const queued = useRef(new Map<SettingKey, Value>());

  const send = useCallback(
    (key: SettingKey, first: Value): Promise<void> => {
      const finish = () => {
        inFlight.current.delete(key);
        confirmed.current.delete(key);
        useSettingsStore.getState().setSaving(key, false);
      };
      // One write at a time for this field; a value queued meanwhile goes next.
      const write = async (value: Value): Promise<void> => {
        try {
          const { userId } = await saveProfileSetting(key, value as never);
          confirmed.current.set(key, value);
          queryClient.setQueryData<AppSettings>(profileSettingsQueryKey(userId), (old) =>
            old ? { ...old, [key]: value } : old,
          );
          const next = queued.current.get(key);
          queued.current.delete(key);
          if (next !== undefined && next !== value) {
            await write(next);
            return;
          }
          finish();
        } catch {
          queued.current.delete(key);
          const back = confirmed.current.get(key);
          finish();
          if (back !== undefined) useSettingsStore.getState().set({ [key]: back });
          failed.current(key);
        }
      };
      inFlight.current.add(key);
      useSettingsStore.getState().setSaving(key, true);
      return write(first);
    },
    [queryClient],
  );

  /** Returns false when nothing changed (same value). */
  const change = useCallback(
    <Key extends SettingKey>(key: Key, value: AppSettings[Key]): boolean => {
      const store = useSettingsStore.getState();
      const current = store.values[key];
      if (current === value) return false;
      if (!useAuthStore.getState().session) {
        store.set({ [key]: value });
        return true;
      }
      if (!inFlight.current.has(key)) confirmed.current.set(key, current);
      store.set({ [key]: value });
      if (inFlight.current.has(key)) queued.current.set(key, value);
      else void send(key, value);
      return true;
    },
    [send],
  );

  return change;
}
