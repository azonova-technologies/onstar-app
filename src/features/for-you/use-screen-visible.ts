import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

const isForeground = (state: AppStateStatus) => state !== 'background' && state !== 'inactive';

/**
 * False while another tab is showing, the app is in the background, or (web) the browser tab
 * is hidden — react-native-web reports a hidden tab as `background`. Video must pause then.
 */
export function useScreenVisible(): boolean {
  const isFocused = useIsFocused();
  const [isAppForeground, setIsAppForeground] = useState(() => isForeground(AppState.currentState));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setIsAppForeground(isForeground(state)));
    return () => subscription.remove();
  }, []);

  return isFocused && isAppForeground;
}
