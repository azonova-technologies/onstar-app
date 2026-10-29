import { act, renderHook } from '@testing-library/react-native';

import { SETTINGS_DEFAULTS } from '@/constants/settings';
import { useAutoplayNextSetting } from '@/features/player/use-autoplay-next-setting';
import { useSettingsStore } from '@/features/settings/settings-store';

describe('useAutoplayNextSetting (3.2-H, from Settings 6.2)', () => {
  it('is on by default and follows the Settings toggle', async () => {
    useSettingsStore.setState({ values: { ...SETTINGS_DEFAULTS }, saving: {} });
    const { result } = await renderHook(() => useAutoplayNextSetting());
    expect(result.current).toBe(true);

    await act(async () => useSettingsStore.getState().set({ autoplayNext: false }));
    expect(result.current).toBe(false);
  });
});
