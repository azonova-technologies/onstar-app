import * as AppleAuthentication from 'expo-apple-authentication';
import { StyleSheet, useColorScheme, View } from 'react-native';

import { ONBOARDING_INTERACTION, ONBOARDING_LAYOUT } from '@/constants/onboarding';

type AppleSignInButtonProps = {
  onPress: () => void;
  disabled: boolean;
  busy: boolean;
};

/** Apple's own button, as its guidelines require. It has no disabled state, so the wrapper does that. */
export function AppleSignInButton({ onPress, disabled, busy }: AppleSignInButtonProps) {
  const isDark = useColorScheme() === 'dark';
  const { AppleAuthenticationButtonStyle: Style, AppleAuthenticationButtonType: Type } = AppleAuthentication;

  return (
    <View
      testID="apple-sign-in"
      aria-disabled={disabled}
      aria-busy={busy}
      pointerEvents={disabled ? 'none' : 'auto'}
      style={{ opacity: disabled ? ONBOARDING_INTERACTION.disabledOpacity : 1 }}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={Type.CONTINUE}
        buttonStyle={isDark ? Style.WHITE : Style.BLACK}
        cornerRadius={ONBOARDING_LAYOUT.buttonRadius}
        style={styles.button}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    height: ONBOARDING_LAYOUT.buttonMinHeight,
  },
});
