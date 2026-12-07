import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** A light tap on phones (save, like). Does nothing on web or if the device has no haptics. */
export function tapHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
