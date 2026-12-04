import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';

import { APPLE_PROVIDER, LINK_ERROR_CODES } from '@/constants/auth';
import { requestAppleCredential } from '@/features/sign-in/apple-credential';
import { supabase } from '@/lib/supabase';
import type { SignInOutcome } from '@/types/auth';

/** Errors after which a guest signs in to Apple normally instead of linking it. */
const SIGN_IN_INSTEAD: readonly string[] = Object.values(LINK_ERROR_CODES);

type AppleToken = { provider: typeof APPLE_PROVIDER; token: string; nonce: string };

/**
 * Links Apple to a guest (same user id, so their data stays), or signs in with it. As with Google,
 * an Apple ID or email that already has an account is signed in to, without merging the guest's data.
 */
async function openSession(credentials: AppleToken, isGuest: boolean) {
  if (isGuest) {
    // Written out in full: passed as a variable, TypeScript picks the browser (OAuth) form of linkIdentity.
    const { provider, token, nonce } = credentials;
    const { data, error } = await supabase.auth.linkIdentity({ provider, token, nonce });
    if (!error) return data.user;
    if (!SIGN_IN_INSTEAD.includes(error.code ?? '')) throw error;
  }
  const { data, error } = await supabase.auth.signInWithIdToken(credentials);
  if (error) throw error;
  return data.user;
}

/** Apple sends the name only the first time, and never inside the token, so it is saved here. */
async function saveName(
  user: { user_metadata?: Record<string, unknown> } | null,
  name: AppleAuthentication.AppleAuthenticationFullName | null,
) {
  const fullName = [name?.givenName, name?.middleName, name?.familyName].filter(Boolean).join(' ').trim();
  if (!fullName || user?.user_metadata?.full_name || user?.user_metadata?.name) return;
  // Signed in either way: a name that fails to save can be typed in Edit profile.
  await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => undefined);
}

/**
 * Sign in with Apple (iOS): the system sheet returns an identity token which Supabase verifies.
 * The nonce ties the token to this request: Apple gets its hash, Supabase the original.
 */
export async function signInWithApple(): Promise<SignInOutcome> {
  const nonce = Crypto.randomUUID();
  const credential = await requestAppleCredential({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
    nonce: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce),
  });
  if (!credential) return 'cancelled';
  if (!credential.identityToken) throw new Error('Apple did not return an identity token.');

  const { data: current, error: sessionError } = await supabase.auth.getSession();
  // Without the session we can't tell a guest apart, and a plain sign-in would leave their data behind.
  if (sessionError) throw sessionError;

  const user = await openSession(
    { provider: APPLE_PROVIDER, token: credential.identityToken, nonce },
    current.session?.user.is_anonymous === true,
  );
  await saveName(user, credential.fullName);
  return 'signed-in';
}
