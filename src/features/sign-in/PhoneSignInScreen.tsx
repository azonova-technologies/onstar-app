import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { ROUTES } from '@/constants/routes';
import { PHONE_COPY, SIGN_IN_COPY, SIGN_IN_LAYOUT } from '@/constants/sign-in';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { MOCK_OTP_ENABLED, normalizePhone, OtpError, requestOtp } from '@/features/sign-in/phone-auth';

/** R3 step 1: the phone number. Sends a code and moves to the OTP screen. */
export function PhoneSignInScreen() {
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // `busy` only updates on the next render; this blocks a second Enter / tap inside the same frame.
  const sendingRef = useRef(false);

  const submit = async () => {
    const phone = normalizePhone(value);
    if (!phone) return setError(PHONE_COPY.invalidNumber);
    if (sendingRef.current) return;
    sendingRef.current = true;
    setError(null);
    setBusy(true);
    try {
      await requestOtp(phone);
      router.push({ pathname: ROUTES.signInOtp, params: { phone, ...(from ? { from } : {}) } });
    } catch (failure) {
      setError(failure instanceof OtpError && failure.kind === 'rate-limited' ? PHONE_COPY.rateLimited : PHONE_COPY.sendError);
    } finally {
      sendingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.column}>
        <View style={styles.header}>
          <BackButton label={SIGN_IN_COPY.back} onPress={() => (router.canGoBack() ? router.back() : router.replace(ROUTES.signIn))} />
        </View>
        <View style={styles.body}>
          <Text role="heading" aria-level={1} style={[Type.title1, styles.text]}>
            {PHONE_COPY.title}
          </Text>
          <Text style={[Type.body, styles.muted]}>{PHONE_COPY.body}</Text>
          <TextInput
            aria-label={PHONE_COPY.label}
            aria-invalid={error ? true : undefined}
            value={value}
            onChangeText={(text) => {
              setValue(text);
              setError(null);
            }}
            onSubmitEditing={submit}
            placeholder={PHONE_COPY.placeholder}
            placeholderTextColor={Colors.dark.textTertiary}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            autoFocus
            keyboardAppearance="dark"
            style={[Type.title3, styles.input, error ? styles.inputError : null]}
          />
          <View aria-live="polite">{error ? <Text style={[Type.body, styles.error]}>{error}</Text> : null}</View>
          {MOCK_OTP_ENABLED ? <Text style={[Type.caption, styles.muted]}>{PHONE_COPY.mockHint}</Text> : null}
          <OnboardingButton label={busy ? PHONE_COPY.sending : PHONE_COPY.send} variant="primary" onPress={submit} disabled={busy} busy={busy} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, alignItems: 'center', backgroundColor: Colors.dark.background },
  column: { flex: 1, width: '100%', maxWidth: SIGN_IN_LAYOUT.maxContentWidth },
  header: { paddingHorizontal: Spacing.two },
  body: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two, gap: Spacing.three },
  text: { color: Colors.dark.text },
  muted: { color: Colors.dark.textSecondary },
  error: { color: Colors.dark.danger },
  input: {
    minHeight: 56,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.dark.inputBorder,
    backgroundColor: Colors.dark.backgroundElement,
    color: Colors.dark.text,
    paddingHorizontal: Spacing.three,
  },
  inputError: { borderColor: Colors.dark.danger },
});
