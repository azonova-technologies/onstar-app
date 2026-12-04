import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** iOS has no live regions, so VoiceOver needs a direct announcement when `message` appears. */
export function useAnnounceOnIos(message: string | null | undefined) {
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
