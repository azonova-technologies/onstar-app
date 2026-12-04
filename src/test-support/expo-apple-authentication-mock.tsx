/** Stand-in for expo-apple-authentication in Jest (the system sheet and button are native). */
import { Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';

export enum AppleAuthenticationScope {
  FULL_NAME = 0,
  EMAIL = 1,
}
export enum AppleAuthenticationButtonType {
  SIGN_IN = 0,
  CONTINUE = 1,
}
export enum AppleAuthenticationButtonStyle {
  WHITE = 0,
  BLACK = 2,
}

export type AppleAuthenticationFullName = { givenName?: string | null; middleName?: string | null; familyName?: string | null };
export type AppleAuthenticationSignInOptions = { requestedScopes?: AppleAuthenticationScope[]; nonce?: string };
export type AppleAuthenticationCredential = {
  identityToken: string | null;
  authorizationCode: string | null;
  fullName: AppleAuthenticationFullName | null;
};

/** Tests set this to show the Apple button; off by default. */
export const mockApple = { available: false };

export const isAvailableAsync = jest.fn(async () => mockApple.available);
export const signInAsync = jest.fn<Promise<AppleAuthenticationCredential>, [AppleAuthenticationSignInOptions?]>();

export function AppleAuthenticationButton({ onPress, style }: { onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable role="button" onPress={onPress} style={style}>
      <Text>Continue with Apple</Text>
    </Pressable>
  );
}
