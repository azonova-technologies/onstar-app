import { useSettingsStore } from '@/features/settings/settings-store';

/**
 * "Autoplay next episode" (3.2-H), from Settings 6.2: the device's copy of the setting, filled
 * from the profile when signed in. Off → Up next shows its card without a countdown (3.5-M).
 */
export function useAutoplayNextSetting(): boolean {
  return useSettingsStore((state) => state.values.autoplayNext);
}
