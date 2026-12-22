import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { ROUTES } from '@/constants/routes';
import { PHONE_COPY, SIGN_IN_COPY, SIGN_IN_LAYOUT } from '@/constants/sign-in';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { formatPhone, MOCK_OTP_ENABLED, OTP_LENGTH, OtpError, requestOtp, RESEND_SECONDS, verifyOtp } from '@/features/sign-in/phone-auth';
import { resolvePostSignInRoute } from '@/features/sign-in/resolve-post-sign-in-route';
import { signInReturnRoute } from '@/features/sign-in/use-sign-in-actions';
import type { SignInOrigin } from '@/types/auth';

const FAILURE_COPY = {
  invalid: PHONE_COPY.invalidCode,
  expired: PHONE_COPY.expiredCode,
  'rate-limited': PHONE_COPY.rateLimited,
  failed: PHONE_COPY.verifyError,
  network: PHONE_COPY.verifyError,
} as const;

/** R3 step 2: the 6-digit code, with a resend timer and error states. */
export function OtpScreen() {
  const router = useRouter();
  const { phone = '', from } = useLocalSearchParams<{ phone?: string; from?: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  // State updates land on the next render; these block a second tap inside the same frame.
  const verifyingRef = useRef(false);
  const resendingRef = useRef(false);

  // Opened without a number (a bare /sign-in/otp URL): there is nothing to verify, so start over.
  useEffect(() => {
    if (!phone) router.replace(from ? { pathname: ROUTES.signInPhone, params: { from } } : ROUTES.signInPhone);
  }, [phone, from, router]);

  useEffect(() => {
    if (seconds <= 0) return;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);

  const finish = async () => {
    if (!from) router.replace(await resolvePostSignInRoute());
    else router.replace(signInReturnRoute(from as SignInOrigin));
  };

  const submit = async (value = code) => {
    if (!phone || value.length !== OTP_LENGTH || busy || verifyingRef.current) return;
    verifyingRef.current = true;
    setError(null);
    setBusy(true);
    try {
      await verifyOtp(phone, value);
      await finish();
    } catch (failure) {
      setError(FAILURE_COPY[failure instanceof OtpError ? failure.kind : 'network']);
      verifyingRef.current = false;
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!phone || resendingRef.current) return;
    resendingRef.current = true;
    setError(null);
    try {
      await requestOtp(phone);
      setCode('');
      setSeconds(RESEND_SECONDS);
      setNotice(PHONE_COPY.resent);
    } catch (failure) {
      setError(failure instanceof OtpError && failure.kind === 'rate-limited' ? PHONE_COPY.rateLimited : PHONE_COPY.sendError);
    } finally {
      resendingRef.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.column}>
        <View style={styles.header}>
          <BackButton label={SIGN_IN_COPY.back} onPress={() => (router.canGoBack() ? router.back() : router.replace(ROUTES.signInPhone))} />
        </View>
        <View style={styles.body}>
          <Text role="heading" aria-level={1} style={[Type.title1, styles.text]}>
            {PHONE_COPY.otpTitle}
          </Text>
          <Text style={[Type.body, styles.muted]}>{PHONE_COPY.otpBody(formatPhone(phone))}</Text>
          <TextInput
            aria-label={PHONE_COPY.otpLabel}
            aria-invalid={error ? true : undefined}
            value={code}
            onChangeText={(text) => {
              const next = text.replace(/\D/g, '').slice(0, OTP_LENGTH);
              setCode(next);
              setError(null);
              setNotice(null);
              if (next.length === OTP_LENGTH) submit(next);
            }}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={OTP_LENGTH}
            autoFocus
            keyboardAppearance="dark"
            style={[styles.input, error ? styles.inputError : null]}
          />
          <View aria-live="polite">
            {error ? <Text style={[Type.body, styles.error]}>{error}</Text> : notice ? <Text style={[Type.body, styles.muted]}>{notice}</Text> : null}
          </View>
          {MOCK_OTP_ENABLED ? <Text style={[Type.caption, styles.muted]}>{PHONE_COPY.mockHint}</Text> : null}
          <OnboardingButton
            label={busy ? PHONE_COPY.verifying : PHONE_COPY.verify}
            variant="primary"
            onPress={() => submit()}
            disabled={busy || code.length !== OTP_LENGTH}
            busy={busy}
          />
          <OnboardingButton
            label={seconds > 0 ? PHONE_COPY.resendIn(seconds) : PHONE_COPY.resend}
            variant="text"
            onPress={resend}
            disabled={seconds > 0 || busy}
          />
          <OnboardingButton label={PHONE_COPY.changeNumber} variant="text" onPress={() => router.back()} />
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
    ...Type.title1,
    minHeight: 64,
    letterSpacing: 10,
    textAlign: 'center',
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.dark.inputBorder,
    backgroundColor: Colors.dark.backgroundElement,
    color: Colors.dark.text,
  },
  inputError: { borderColor: Colors.dark.danger },
});
