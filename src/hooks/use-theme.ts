import { Colors } from '@/constants/theme';

/** The app is dark only: one palette on every platform, whatever the system scheme says. */
export function useTheme() {
  return Colors.dark;
}
