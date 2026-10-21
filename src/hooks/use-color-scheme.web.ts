import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const subscribeToNothing = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Static rendering has no access to the user's scheme, so the server and the first
 * hydration pass both render 'light'; React then re-renders with the real value.
 */
export function useColorScheme() {
  const isHydrated = useSyncExternalStore(subscribeToNothing, getClientSnapshot, getServerSnapshot);
  const colorScheme = useRNColorScheme();

  return isHydrated ? colorScheme : 'light';
}
