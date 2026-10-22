import { ONBOARDING_INTERACTION } from '@/constants/onboarding';
import type { PressableInteractionState } from '@/types/onboarding';

/** Shared press / hover / disabled feedback. Opacity only, so nothing reflows. */
export function pressableOpacity({ pressed, hovered }: PressableInteractionState, disabled = false): number {
  if (disabled) return ONBOARDING_INTERACTION.disabledOpacity;
  if (pressed) return ONBOARDING_INTERACTION.pressedOpacity;
  if (hovered) return ONBOARDING_INTERACTION.hoveredOpacity;
  return 1;
}
