import { renderHook } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';

import { useAnnounceOnIos } from '@/hooks/use-announce-on-ios';

describe('useAnnounceOnIos', () => {
  const os = Platform.OS;
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

  beforeEach(() => announce.mockClear());
  afterEach(() => {
    Platform.OS = os;
  });

  it('announces each time a message appears, including the same one after it cleared', async () => {
    Platform.OS = 'ios';
    const { rerender } = await renderHook((message: string | null) => useAnnounceOnIos(message), {
      initialProps: null as string | null,
    });
    expect(announce).not.toHaveBeenCalled();
    await rerender('Save failed');
    await rerender('Save failed');
    expect(announce).toHaveBeenCalledTimes(1);
    await rerender(null);
    await rerender('Save failed');
    expect(announce.mock.calls).toEqual([['Save failed'], ['Save failed']]);
  });

  it.each(['android', 'web'] as const)('leaves %s to its live region', async (platform) => {
    Platform.OS = platform;
    await renderHook(() => useAnnounceOnIos('Save failed'));
    expect(announce).not.toHaveBeenCalled();
  });
});
