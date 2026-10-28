import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * True while VoiceOver / TalkBack is on (iOS / Android). Always false on web: react-native-web
 * can't tell and answers `true` for everyone, so web relies on pausing while focus is on the
 * Up next card instead (3.5-G).
 */
export function useScreenReaderEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let isActive = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((value) => {
        if (isActive) setEnabled(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setEnabled);
    return () => {
      isActive = false;
      subscription.remove();
    };
  }, []);

  return enabled;
}
