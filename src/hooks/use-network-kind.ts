import { NetworkStateType, useNetworkState } from 'expo-network';

import type { NetworkKind } from '@/types/settings';

export function networkKindOf(type: NetworkStateType | undefined): NetworkKind {
  if (type === NetworkStateType.CELLULAR) return 'cellular';
  if (type === NetworkStateType.WIFI) return 'wifi';
  if (type === undefined || type === NetworkStateType.UNKNOWN) return 'unknown';
  return 'other';
}

/**
 * Mobile data or not, for Data saver (6.2-E). Follows changes while mounted. On web `expo-network`
 * can't tell the type, so it reads `unknown` and Data saver never caps there.
 */
export function useNetworkKind(): NetworkKind {
  return networkKindOf(useNetworkState().type);
}
