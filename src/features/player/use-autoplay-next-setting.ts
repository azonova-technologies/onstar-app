import { PLAYER_DEFAULTS } from '@/constants/player';

/**
 * "Autoplay next episode" (3.2-H). Settings 6.2 isn't built yet, so this is always on; the
 * settings screen will replace only this body (e.g. a persisted preference).
 */
export function useAutoplayNextSetting(): boolean {
  return PLAYER_DEFAULTS.autoplayNext;
}
