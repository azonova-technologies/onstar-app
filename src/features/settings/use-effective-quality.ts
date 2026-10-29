import { effectiveQuality, qualityLabel } from '@/features/settings/settings';
import { useSettingsStore } from '@/features/settings/settings-store';
import { useNetworkKind } from '@/hooks/use-network-kind';
import type { EffectiveQuality } from '@/types/settings';

/**
 * The quality playback would use (6.2-D, E): the Settings choice, capped at 480p by Data saver on
 * mobile data. Videos have no renditions yet (local reference clips), so only the Player's chip shows it.
 */
export function useEffectiveQuality(): EffectiveQuality & { label: string } {
  const setting = useSettingsStore((state) => state.values.videoQuality);
  const dataSaver = useSettingsStore((state) => state.values.dataSaver);
  const network = useNetworkKind();
  const effective = effectiveQuality(setting, dataSaver, network);
  return { ...effective, label: qualityLabel(effective.quality) };
}
