import type { PressableStateCallbackType } from 'react-native';

export type OnboardingSlideContent = {
  id: string;
  headline: string;
  supportingLine: string;
};

export type OnboardingButtonVariant = 'primary' | 'secondary' | 'text';

/** react-native-web also reports hover/focus to Pressable style callbacks; native only reports `pressed`. */
export type PressableInteractionState = PressableStateCallbackType & {
  hovered?: boolean;
};
