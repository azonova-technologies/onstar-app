# Feature 1.3 — Sign in: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-21
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Branch:** `feat/sign-in` (committed locally, not pushed)
**Status:** Built and verified on web (tests, lint, typecheck, static export, browser check). Expo Go on a phone reported working by the user after clearing app data (see §9).

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **1.3 Sign in** | Back chevron top-left, **Skip** top-right, title "Sign in to keep watching", **Continue with Google**, footer "By continuing you agree to the **Terms** and **Privacy Policy**." |
| PRD | Google via `signInWithOAuth`; Skip → `signInAnonymously()` (real `auth.uid()`, upgrade later via `linkIdentity`); `handle_new_user` trigger (dashboard); session in Zustand; Supabase reads via TanStack Query; Expo Go only; next screen 1.5 Taste picker |
| `docs/feature-1.2-onboarding-report.md` §11 | Integration points: `src/app/sign-in.tsx` placeholder, routes file, `router.back()` to slides, reuse `OnboardingButton`, don't touch the onboarding flag |
| Expo v57 docs | `expo-auth-session` `makeRedirectUri`, `expo-web-browser` `openAuthSessionAsync` / `maybeCompleteAuthSession`, Using Supabase guide, environment variables (static `process.env.EXPO_PUBLIC_*` only), `+native-intent` (not usable on web) |

## 2. What was built

### Behaviour

| Action | Result |
| --- | --- |
| **Continue with Google** | Supabase builds the Google URL (PKCE) → opens in an auth session (in-app browser on phones, popup on web) → Google → Supabase → `/auth/callback?code=…` → `exchangeCodeForSession` → `router.replace('/taste-picker')` |
| Close / dismiss the Google window | Stays on Sign in, no error, buttons re-enabled |
| **Skip** | `signInAnonymously()` → `router.replace('/taste-picker')` |
| Any failure | Short message under the button ("We couldn't sign you in with Google…" / "We couldn't continue without an account…"); tap again to retry |
| While a sign-in is running | Both buttons disabled + `aria-busy`; label changes to "Opening Google…" or "Skipping…"; fast double-taps start only one sign-in |
| **Back** chevron | `router.back()` to the slides; if opened directly by URL (no history) → `/onboarding` |
| **Terms / Privacy Policy** | Open static pages; their back button returns to Sign in (or `/sign-in` when opened directly) |

`replace` (not `push`) after sign-in, so Back from the Taste picker never returns to Sign in.

### Auth plumbing

- **`src/lib/supabase.ts`** — single client. AsyncStorage for sessions, `flowType: 'pkce'`, `detectSessionInUrl: false` (we exchange the code ourselves). Auto-refresh runs only while the app is in the foreground on native (`AppState`). Fails at startup with a clear message if the env vars are missing.
- **Static web rendering safe** — web uses `output: static`, so this module also runs in Node during `expo export`. There it uses no storage and no auto-refresh timer (a timer would keep the export process alive).
- **`src/store/auth.ts`** — Zustand store `{ session, status: 'restoring' | 'ready' }`, fed by `supabase.auth.onAuthStateChange` (subscribed once in the root layout).
- **TanStack Query** — `QueryClientProvider` in the root layout; each sign-in action is a `useMutation` (pending / error state for free). Mutations never retry automatically, so a retry can't open a second Google window.
- **`/auth/callback` route** — where the OAuth redirect lands. On web it calls `WebBrowser.maybeCompleteAuthSession()` so the popup hands the URL back and closes. On Android the redirect can also arrive as a deep link that pushes this screen, so it steps back to Sign in (which owns the code exchange) instead of stranding the user.

### File map

| File | Purpose |
| --- | --- |
| `src/features/sign-in/SignInScreen.tsx` (+ test) | Wireframe 1.3 screen |
| `src/features/sign-in/LegalFooter.tsx` | Footer with Terms / Privacy links (real `<a>` on web) |
| `src/features/sign-in/auth-actions.ts` (+ test) | `signInWithGoogle()` and `continueAsGuest()` |
| `src/features/sign-in/use-sign-in-actions.ts` | Mutations, double-tap guard, error copy, navigation |
| `src/features/auth-callback/AuthCallbackScreen.tsx` (+ test) | OAuth redirect landing screen |
| `src/features/legal/LegalScreen.tsx` (+ test) | Static Terms / Privacy page |
| `src/components/BackButton.tsx` (+ test) | Shared chevron button (drawn with borders, no icon library) |
| `src/lib/supabase.ts` | Supabase client singleton |
| `src/lib/oauth-redirect.ts` (+ test) | Reads `code` / `error` from the redirect URL (query or fragment) |
| `src/lib/query-client.ts` | Creates the QueryClient |
| `src/store/auth.ts` (+ test) | Zustand session store + `subscribeToAuthChanges()` |
| `src/constants/auth.ts`, `sign-in.ts`, `legal.ts`, `navigation.ts` | Copy, sizes, callback path, provider |
| `src/constants/routes.ts` | Added `/auth/callback`, `/taste-picker`, `/terms`, `/privacy` |
| `src/constants/pending-features.ts` | Taste-picker placeholder copy (sign-in placeholder removed) |
| `src/types/auth.ts`, `src/types/legal.ts` | Auth state, outcomes, actions, legal page types |
| `src/app/sign-in.tsx`, `auth/callback.tsx`, `terms.tsx`, `privacy.tsx`, `taste-picker.tsx` | Thin routes |
| `src/app/_layout.tsx` | `QueryClientProvider` + auth subscription |
| `src/features/onboarding/OnboardingButton.tsx` | Optional `disabled` / `busy` props (backward compatible) |
| `src/constants/onboarding.ts` | Added `disabledOpacity` |
| `.env.example` | Names of the two required env vars (committable; `.env.local` stays git-ignored) |
| `package.json`, `package-lock.json` | New dependencies |
| `TASKS.md`, `README.md` | Progress tracker; setup + auth notes |

### Packages added (`npx expo install`)

`@supabase/supabase-js` ^2.118, `@tanstack/react-query` ^5.104, `zustand` ^5.0, `expo-auth-session` ~57.0.16 (`expo-web-browser` was already installed). All pure JS or bundled in Expo Go — no development build needed.

## 3. Layout and accessibility

- Safe-area aware. Header: back (44×44 target) left, Skip right. Title (level-1 heading), outlined Google button, error area, footer pinned to the bottom.
- Phones: full width. Tablet / desktop: centered 480 px column, no horizontal scroll.
- Light and dark themes via `useTheme()`.
- Interactive states: pressed and hover (web) opacity; disabled 0.5 opacity + `aria-disabled`; `aria-busy` while signing in.
- Errors: always-mounted `aria-live="polite"` region (web / Android); explicit VoiceOver announcement on iOS (no live regions there).
- Keyboard (web): Tab order Back → Skip → Continue with Google → Terms → Privacy Policy.
- No animations were added, so reduced motion needs no handling here (the Stack's fade already respects it from 1.1).

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| A | Implicit or PKCE OAuth flow | **PKCE** — the redirect carries a one-time code, not tokens in the URL |
| B | Where the redirect lands | Dedicated **`/auth/callback`** route (needed for the web popup to close; avoids an Android deep link landing on the splash) |
| C | Navigation after sign-in | **`router.replace`** — Back must not return to Sign in |
| D | Closed Google window | Treated as a cancel, **not an error** |
| E | Buttons | Reused `OnboardingButton` (added `disabled` / `busy`) instead of duplicating styles |
| F | Back chevron icon | Drawn with borders — no icon font or native module, identical on all platforms |
| G | Legal page text | Neutral placeholder copy; no legal terms invented |
| H | Missing env vars | Fail fast at startup with a clear message |
| I | Taste picker | Placeholder route (same pattern as `/home`) so typed routes compile |

## 5. Verification

| Check | Result |
| --- | --- |
| `npx jest` | **14 suites, 69 tests passed** (33 from 1.1–1.2, 36 new); no leaked timers |
| `npx expo lint` | 0 problems |
| `npx tsc --noEmit` | 0 errors (after the dev server regenerated route types) |
| `npx expo export -p web` | 10 static routes incl. `/sign-in`, `/auth/callback`, `/taste-picker`, `/terms`, `/privacy` |
| Exported `/sign-in` HTML | Title, both buttons, `<a href="/terms">`, `<a href="/privacy">`, `aria-label="Go back"`, heading, live region present |

Browser checks (web, dev server):

| Check | Result |
| --- | --- |
| 375 px light | Matches the wireframe; no horizontal scroll |
| 1440 px dark | Centered column; colours invert |
| Skip | Real anonymous Supabase session created (`is_anonymous: true`) |
| Terms link → Back | Opens `/terms`, back returns to `/sign-in` |
| Keyboard | Tab order Back → Skip → Google |
| Console | No app errors |
| Google (web) | Reported working by the user |

**Tests cover:** layout and roles; back (with and without history); Terms / Privacy links; Google pending state locks both buttons and is busy; Google success → replace Taste picker; cancel → no error; Google error shown and buttons re-enabled; Skip success; guest error shown and cleared on retry; double tap starts one sign-in; Google flow passes the redirect and `skipBrowserRedirect`, exchanges the code, handles cancel / dismiss, Supabase URL error, provider error, missing code, failed exchange; anonymous success / failure; store restoring → ready, sign-in / sign-out mirrored, unsubscribe; redirect parsing for `onstar://`, `exp://`, query and fragment errors; callback screen steps back or replaces; legal page heading, paragraphs, back fallback.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| Static web export would run the Supabase client in Node (no storage, refresh timer keeps process alive) | Server: no storage, no persistence, no auto-refresh |
| Jest worker didn't exit (TanStack's 5-minute mutation GC timers) | Test client uses `gcTime: Infinity`; production client unchanged |
| Flaky async assertions (TanStack batches state updates to a later tick) | `findBy…` / `waitFor` instead of a single `act` flush |
| `role="alert"` inside a live region could double-announce on web | Live region only, plus explicit iOS announcement |
| Type casts (`as never`, `as Session`) in tests | Real `AuthError` values and fully-typed `User` / `Session` fixtures |

## 7. Deviations from the brief's rules (and why)

- **Default exports in `src/app/*`** — Expo Router requires them; each is a thin wrapper around a named component.
- **Placeholder legal pages and Taste picker** — requested / needed as stubs; no fake legal content.
- **Extra files** beyond the deliverables list: `/auth/callback`, `/taste-picker`, `BackButton`, `.env.example`.
- **`OnboardingButton` changed** — two optional props; Onboarding behaviour and tests unchanged.
- **Hover** — web only; native has pressed state only.
- **Native devices** — not run by Claude; the user confirmed Expo Go after clearing app data (§9).

## 8. Supabase dashboard steps (manual)

1. Authentication → Providers → **Anonymous sign-ins** on. *(Confirmed already on — Skip worked.)*
2. **Google** provider on; client ID + secret. *(User reports Google works on web.)*
3. Authentication → URL Configuration → Redirect URLs — use wildcards so `/auth/callback` matches:
   - `onstar://**` (development / production builds)
   - `exp://**` (Expo Go)
   - `http://localhost:8081/**` (web dev)
   - `https://<cloudflare-pages-domain>/**` (web prod)

   If a redirect isn't allowed, Supabase silently sends the user to the Site URL and Google sign-in never finishes.
4. **`handle_new_user` trigger** — profiles row + 500 seed coins for every new auth user (guests included). Not verified here.

## 9. Phone (Expo Go) note

The user first saw the app open straight on Home on the phone. Cause: the phone still had `onstar.hasSeenOnboarding = "true"` from an earlier test, so the splash treated it as a returning user (designed 1.1 behaviour). After clearing Expo Go's app data, the full flow worked on the phone. No code change was needed; see follow-up #1 for the related product gap.

## 10. Follow-up tasks

1. **Splash session check** (`src/features/splash/resolve-launch-route.ts`): a returning user with **no session** currently goes to Home. Proposed rule: no flag → Onboarding; flag + no session → Sign in; flag + session → Home.
2. **Guest → Google upgrade:** pressing Google while signed in as a guest creates a separate account. Use `linkIdentity` for anonymous users.
3. **Feature 1.5 Taste picker** — replace the placeholder; saves to the profile.
4. Confirm the `handle_new_user` trigger creates the profile + 500 coins for both guest and Google users.
5. Test Google on physical iOS and Android (Expo Go), especially the Android deep-link → callback → back step.
6. Safari may block the Google popup because of the short async step before it opens; test and, if needed, open the popup first.
7. Replace the legal placeholder text with final Terms and Privacy Policy before store submission.
8. Carried over: real brand logo / key art; `useNativeDriver` web warning; unused template dependencies.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `cp .env.example .env.local` | Then fill in the Supabase URL and anon key |
| `npm ci` | Install exact dependency versions |
| `npm start` | Expo Go (scan QR); also generates route types on a fresh clone |
| `npm run web` | Web at `http://localhost:8081` |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Retest first launch:** web — `localStorage.clear()` in devtools; phone — clear Expo Go's app data.
