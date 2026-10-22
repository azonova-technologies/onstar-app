import { ONBOARDING_INTERACTION } from '@/constants/onboarding';
import { pressableOpacity } from '@/lib/pressable-opacity';

describe('pressableOpacity', () => {
  it('is fully opaque at rest', () => {
    expect(pressableOpacity({ pressed: false, hovered: false })).toBe(1);
  });

  it('dims on hover, more on press, most when disabled', () => {
    expect(pressableOpacity({ pressed: false, hovered: true })).toBe(ONBOARDING_INTERACTION.hoveredOpacity);
    expect(pressableOpacity({ pressed: true, hovered: true })).toBe(ONBOARDING_INTERACTION.pressedOpacity);
    expect(pressableOpacity({ pressed: true, hovered: false }, true)).toBe(ONBOARDING_INTERACTION.disabledOpacity);
  });
});
