# OnStar TV: iOS build plan

Status: **revision 4 — decisions finalised** · 2026-12-03 · source: `origin/main` @ `cb97082`

**Progress marked 2026-12-04** (`main` @ `f207c95`): ✅ done · 🟡 partly done · ⏳ pending. Summary in [ios-status.md](ios-status.md). The audit text below describes the repo before this work.

Labels:
- **[V]**: verified against the linked page on 2026-11-24.
- **[U]**: unverified (memory or inference). Check it before relying on it.
- **[Repo]**: read from the code at `origin/main`, with file and line.

## What changed from revision 3 (session 2026-12-03)

| # | Change |
|---|---|
| S1 | **All 9 decisions are now finalised.** D1, D5, D7, D8, D9 decided in this session. |
| S2 | **Repo audit complete.** Android APK and web deploy are fully done. iOS: zero work done on `main` — build starts at Phase 1 Step 1. |
| S3 | **D7 changed from "replace" to `linkIdentity`.** Guest data (My List, history, preferences) carries over on sign-in. Needs manual linking enabled in hosted Supabase. Affects both platforms. |
| S4 | **D8 confirmed Allow.** AirPlay on by default; client must confirm content rights permit external display. |
| S5 | **Exact starting-point documented** in §4.6 so the next developer session picks up without re-reading everything. |

---

## All decisions — final

| # | Decision | Status | Detail |
|---|---|---|---|
| D1 | Apple account ownership | ✅ **Client owns, Azonova is Admin** | Client is Account Holder. Preetham (Azonova) is Admin. |
| D2 | Store name | ✅ **"OnStar TV"** | Exact casing. Counsel check required before store submission (GM's OnStar mark). |
| D3 | Sign in with Apple | ✅ **Before any reviewed build** | Not needed for internal TestFlight. Required before external beta or store submission. |
| D4 | Builds | ✅ **Staging now, production later** | Create both App Store Connect records to reserve IDs. Production waits for `OnStar-Production` (ADR-0001). |
| D5 | Account ownership | ✅ **Client owns Apple + Expo** | Azonova is Admin on both. |
| D6 | Identifiers | ✅ **ADR IDs + dev variant** | dev: `com.onstartv.app.dev`, staging: `com.onstartv.app.staging`, production: `com.onstartv.app`. |
| D7 | Guest → Google sign-in | ✅ **`linkIdentity` — carry over guest data** | Replace `signInWithOAuth` with `supabase.auth.linkIdentity`. Enable manual linking in hosted Supabase Auth. Applies to both platforms. |
| D8 | AirPlay | ✅ **Allow (default)** | `allowsExternalPlayback` stays `true`. Confirm content rights with client. |
| D9 | Client distribution | ✅ **TestFlight internal** | Client gets an App Store Connect user (Marketing role). No Beta App Review. |

---

## Executive summary

**What we're doing.** We build the existing Expo app for iOS with **EAS Build**, in the cloud, from the same codebase as the APK. We ship it to testers and the client through **TestFlight internal**. A separate native Swift app isn't needed for anything here.

The repo work is:
- `app.config.ts` with three variants
- `eas.json`
- a handful of iOS fixes
- a GitHub Actions workflow that triggers EAS and mirrors `android-apk.yml`'s triggers and environment

**Current repo state (audited 2026-12-03):**
- ✅ Android APK — `android-apk.yml` complete, signed release APK on push/tag/PR
- ✅ Web app — `deploy-staging-web.yml` and `deploy-staging-admin.yml` complete, Cloudflare Workers
- ❌ iOS — zero work on `main`. Starting at Phase 1 Step 1.
- 🟡 **Update 2026-12-04:** iOS preparation is merged (#34–#38). No iOS build yet; it waits on the Apple and Expo accounts.

**Key finding.** The APK is **not** an EAS build. `.github/workflows/android-apk.yml` runs `expo prebuild` and `./gradlew app:assembleRelease` on `ubuntu-latest` [Repo]. iOS can't be built that way (no macOS on Linux runners, ADR-0001 rules out macOS runners). So iOS mirrors the APK's **triggers, backend values and versioning**, and builds on EAS.

**How long.** About **9–12 developer days**: 10–13 if we also make guest deletion work, which is needed before the store but not for internal TestFlight. Calendar time depends on Apple enrollment: an Organization takes about 1–2 weeks because of D-U-N-S and verification.

**What it costs.**
- Apple Developer Program: **$99 per year** [V](https://developer.apple.com/programs/enroll/)
- EAS: **$0** on the free plan (15 iOS builds a month, low-priority queue), or **$19 a month** on Starter [V](https://expo.dev/pricing)

---

## 0. How the APK is built today, and what iOS mirrors

| Aspect | Android APK today [Repo] | iOS plan |
|---|---|---|
| Workflow | `.github/workflows/android-apk.yml` | New `.github/workflows/ios-eas.yml` |
| Build | `ubuntu-latest`, `npx expo prebuild --platform android --clean --no-install`, then Gradle `assembleRelease` | `ubuntu-latest` only **starts** an EAS build. EAS macOS builds it with the `sdk-57` image, Xcode 26.6 [V](https://docs.expo.dev/build-reference/infrastructure/). |
| Triggers | push `main`; tag `v*`; PRs touching `app.json`, `package*.json` or `plugins/**`; `workflow_dispatch` | Same events. **Stage A:** `workflow_dispatch` and `v*` only. **Stage B:** push `main` through the fingerprint action. PRs run `npx expo prebuild --platform ios --no-install` as a config check. |
| Backend values | Repo **variables**: `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STREAM_CUSTOMER_CODE`, plus `EXPO_PUBLIC_CATALOGUE_SOURCE=live` | Same values as **EAS environment variables** (§4.1). EAS builders don't see GitHub variables. |
| Signing | Keystore from `ANDROID_*` secrets through `plugins/with-android-release-signing.js` | EAS-managed certificate and profiles. No Apple secrets in GitHub. |
| Build number | `versionCode = github.run_number` | ✅ EAS remote version source with `autoIncrement` [V](https://docs.expo.dev/build-reference/app-versions/) |
| Identity | `com.onstartv.app` and `onstar`, **production** IDs on a staging backend | ADR IDs: staging `com.onstartv.app.staging` / `onstar-staging`; production `com.onstartv.app` / `onstar`; dev `com.onstartv.app.dev` / `onstar-dev` |
| Output | `.apk` artifact, 30 days | TestFlight build, expires after 90 days [V](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview) |

---

## 1. Current state: Android vs iOS readiness

| Item | Android today [Repo] | iOS today [Repo] | Needed for iOS |
|---|---|---|---|
| App ID | `android.package: com.onstartv.app` | **missing** | ✅ `ios.bundleIdentifier` per variant [V](https://docs.expo.dev/versions/latest/config/app/) |
| Build number | plugin sets `versionCode` | **missing** | ✅ EAS remote plus `autoIncrement`. Don't set `ios.buildNumber` by hand. |
| Version | `expo.version: 1.0.0` | shared | Keep one shared `version` |
| Display name | `name: "OnStar"` | same | ✅ **D2: "OnStar TV".** Per variant: "OnStar TV", "OnStar TV Staging", "OnStar TV Dev". |
| `infoPlist` | — | none | ✅ Only `ios.config.usesNonExemptEncryption: false` [V key]. No ATS exceptions. |
| `supportsTablet` | — | unset (default `false`) | ✅ Keep `false` |
| Variants | none (static `app.json`) | none | ✅ **`app.json` → `app.config.ts`.** `APP_VARIANT` = `development` / `staging` / unset (production). Unset must reproduce today's config exactly (R10 test). |
| Icon | `assets/images/android-icon-*.png` | `ios.icon: ./assets/expo.icon` | ⏳ **Bug B8: looks like the Expo template icon.** Replace before the first client build. |
| `expo-dev-client` | not installed | — | ✅ `npx expo install expo-dev-client` |
| `eas.json` | none | — | ✅ Create (§4.1) |
| `extra.eas.projectId` | none | — | ⏳ `eas init` |
| `ios-eas.yml` workflow | n/a | **missing** | ✅ New workflow (§4.3) |

---

## 2. Native dependency and iOS behaviour audit

SDK 57 requires **iOS 16.4 or later** and **Xcode 26.4 or later** [V](https://docs.expo.dev/versions/v57.0.0/).

### 2.0 Native modules

| Package | Used in `src/`? [Repo] | iOS notes |
|---|---|---|
| `expo-video` | `FeedVideo.tsx`, `SeriesPlayer.tsx` | §2.1 |
| `expo-auth-session`, `expo-web-browser` | `sign-in/auth-actions.ts` | §2.2 |
| `expo-image-picker`, `expo-image-manipulator` | `edit-profile/pick-photo.ts` | §2.6 |
| `expo-glass-effect`, `@expo/ui`, `expo-symbols` | No imports in `src/` | Autolink only. `GlassView` falls back on iOS < 26 [V]. |
| `expo-network` | `feedback-actions.ts:19`, settings | `isInternetReachable` always equals `isConnected` on iOS [V]. |
| `@react-native-async-storage/async-storage` | every Zustand store and Supabase session | Check privacy-manifest reasons after first upload (§3.3) |
| No push notifications | In-app list only | **Decline the push key** when EAS offers one. |

### 2.1 `expo-video` with Cloudflare Stream HLS

- HLS cache doesn't work on iOS [V]. Swiping back refetches.
- `surfaceType="textureView"` (`FeedVideo.tsx:81`) is Android-only — harmless on iOS [V].
- **Silent switch (B3):** `audioMixingMode` defaults to `'auto'`. Decide the behaviour, test on device (P-06), then set the right option.
- **Player count and memory (B2):** For You mounts up to 4 players. iOS kills apps under memory pressure. Run the 15-minute soak (P-17) on the lowest-RAM device.
- **AirPlay (D8 ✅ Allow):** `allowsExternalPlayback` defaults to `true` on iOS [V]. No code change needed. Confirm content rights with client.

### 2.2 Google sign-in on iOS

Flow in `src/features/sign-in/auth-actions.ts:16-37`:
1. `makeRedirectUri({ path: 'auth/callback' })`
2. `signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } })`
3. `WebBrowser.openAuthSessionAsync`
4. `exchangeCodeForSession(code)`

- **Pass the scheme explicitly** (`makeRedirectUri({ scheme: <variant scheme>, path })`), read from `expo-constants`. This is a required fix before the first build. ✅ Done (#35).
- **Supabase allowlist:** Add `onstar-staging://**` and `onstar-dev://**` to hosted Supabase Auth → URL Configuration. ✅ Done on staging; ⏳ production.

### 2.3 Guest → Google sign-in (D7 ✅ `linkIdentity`)

✅ **Implemented (#38)** and tested on staging web in Chrome. See §4.6 for how it behaves.

- **D7 decided: `linkIdentity`.** Replace `signInWithOAuth` call with `supabase.auth.linkIdentity({ provider: 'google' })` while a guest is signed in.
- Enable **manual linking** in hosted Supabase Auth settings.
- Guest row gets promoted server-side; local AsyncStorage data stays on the device (continuity for My List, history).
- Applies to **both platforms** (Android fix too).

### 2.4 Gestures and safe areas

- Root stack `animation: 'fade'` — test edge-swipe feel (G-01, B10).
- `gestureEnabled: !dirty` on EditProfile, Feedback, DeleteAccount — silently blocks edge swipe, no discard prompt (B6, accept or 0.25 day fix).
- History row `PanResponder` can block edge-swipe back (B4, 0.25 day fix).

### 2.5 Keyboard and forms

`KeyboardAvoidingView behavior='padding'` in Feedback, EditProfile, DeleteAccount [Repo]. Test on SE size (K-01, B7).

### 2.6 Photo picker

- **Bug B1:** `pick-photo.ts:33-37` asks for photo-library permission before `launchImageLibraryAsync`. On iOS the library needs no permission for images [V]. Fix: skip library permission on iOS, keep camera permission. (0.25 day) ✅ Fixed (#35).

### 2.7 Local video server and ATS

Staging and production use HTTPS. **ATS doesn't affect any non-dev build.** Don't add `NSAllowsArbitraryLoads`.

### 2.8 Accessibility (VoiceOver)

- `accessibilityLiveRegion` / `aria-live` are Android-only in RN [V]. `announceForAccessibility` calls already added in 5 screens [Repo].
- **Bug B5:** Inline errors in DeleteAccount, EditProfile, Feedback are silent under VoiceOver (3 files, 0.25 day fix). ✅ Fixed (#35).

### 2.9 iOS bugs and gaps

| # | Issue | File | Severity | Fix effort | Status |
|---|---|---|---|---|---|
| B1 | Unneeded photo-library prompt; denial blocks picker | `src/features/edit-profile/pick-photo.ts:33-37` | Medium | 0.25 day | ✅ Fixed (#35); device check due |
| B2 | Possible OOM kill with 4 concurrent HLS players | `src/constants/for-you.ts:56-58` | High if reproduces | 0.25–0.5 day | ⏳ Measure on device |
| B3 | Silent-switch behaviour not defined | `FeedVideo.tsx`, `SeriesPlayer.tsx:231` | Medium | 0.25 day | ⏳ Decide, then test on device |
| B4 | History swipe blocks edge-swipe back | `src/features/history/HistoryRow.tsx:110-123` | Low–Medium | 0.25 day | ✅ No code change needed; confirm (M-02) |
| B5 | Inline errors silent under VoiceOver | 3 files in §2.8 | Medium | 0.25 day | ✅ Fixed (#35); device check due |
| B6 | Edge swipe silently blocked on dirty forms | `EditProfileScreen.tsx:249`, `FeedbackScreen.tsx:155` | Low | accept, or 0.25 day | ⏳ Accept or fix |
| B7 | Keyboard may cover fields on SE | 3 `KeyboardAvoidingView` screens | Low | test first | ⏳ Test on device |
| B8 | iOS icon looks like the Expo template | `assets/expo.icon/` | **High for client** | design time | ⏳ Needs artwork |
| B9 | Weaker offline check on iOS | `src/features/feedback/feedback-actions.ts:19` | Low | accept | ⏳ Accept |
| B10 | Back-swipe feel with root `fade` | `src/app/_layout.tsx` | Low | test first | ⏳ Test on device |
| **B11** | **Guests can't delete their account. Store blocker.** | `delete-account.ts:15`, `supabase/functions/delete-account/core.ts:169` | **High before store** | 1 day | ✅ Fixed (#37); live on staging |

---

## 3. Apple and App Store requirements

### 3.1 Apple Developer Program

**D1 ✅: Organization account, owned by the client. Preetham (Azonova) is Admin.**

To decide this week, ask the client:
- What is the exact legal name of the company?
- Does it have a D-U-N-S number?
- Who at the client can sign Apple's agreements?

**Roles:**
- Account Holder: client (signs agreements, requests API access)
- **Preetham: Admin** (EAS credential creation needs Admin or higher [V](https://docs.expo.dev/app-signing/apple-developer-program-roles-and-permissions/))
- Client tester: **Marketing** role (internal testers need Account Holder, Admin, App Manager, Developer or Marketing [V](https://developer.apple.com/testflight/))

### 3.2 Distribution

**D9 ✅: TestFlight internal.** No Beta App Review. 100 testers, 30 devices each, builds expire in 90 days [V](https://developer.apple.com/testflight/). The client gets an App Store Connect user (Marketing role) and there is no Beta App Review.

### 3.3 Compliance checklist

| Item | Status | Action |
|---|---|---|
| **App name / IP (5.2.1)** | "OnStar" is a GM brand [V](https://apps.apple.com/us/app/id1468285803). | D2: "OnStar TV". Counsel check before store submission. Internal TestFlight isn't reviewed. |
| Privacy manifest | Expo packages ship their own. | Read the first upload's warning email and add missing reasons through `ios.privacyManifests`. |
| App Privacy labels | Collected: name, email (Google), user ID, photo, feedback, watch history, likes/saves. No tracking/ads. | Draft now; client approves. |
| Export compliance | App uses HTTPS and OS crypto only. | ✅ Set (#34). Set `ios.config.usesNonExemptEncryption: false`. |
| **4.8 Login Services** | Google is a named social login → Sign in with Apple required. | 🟡 D3: merged (#40); needs Apple and Supabase setup, then a device test (§4.6). |
| **5.1.1(v) Account deletion (B11)** | Guests were refused (store blocker); fixed. | ✅ B11 fixed (#37). 🟡 Token revocation merged (#40); needs setup (§4.6). Fix B11 before store. When Sign in with Apple lands, add token revocation. |
| **3.1.1 IAP** | Coins/VIP/unlocks must use IAP on iOS. No web checkout links on iOS. | Now: "coming soon" only. Later: `react-native-purchases` or `expo-iap`. |
| Age rating | Likely 13+ or 16+ for short dramas. | Client answers the questionnaire at store submission. |
| Build SDK | iOS 26 SDK required now. iOS 27 SDK required from April 2027. | SDK 57 / Xcode 26.6 is fine now. Upgrade before April 2027. |

---

## 4. Build and release pipeline

### 4.1 `app.config.ts` and `eas.json`

**`app.config.ts`** (written on `feat/ios-app-config`):

```ts
import { ExpoConfig } from 'expo/config';

const variant = process.env.APP_VARIANT;

const variants = {
  development: {
    name: 'OnStar TV Dev',
    bundleIdentifier: 'com.onstartv.app.dev',
    scheme: 'onstar-dev',
  },
  staging: {
    name: 'OnStar TV Staging',
    bundleIdentifier: 'com.onstartv.app.staging',
    scheme: 'onstar-staging',
  },
  production: {
    name: 'OnStar TV',
    bundleIdentifier: 'com.onstartv.app',
    scheme: 'onstar',
  },
};

// See app.config.ts in the repo root for the full function.
```

Notes:
- **Unset keeps today's name, scheme and `android.*`** (the Gradle APK and web builds) and only adds the iOS keys with the production bundle ID → R10 test (`app.config.test.ts`).
- `APP_VARIANT=production` sets the name "OnStar TV", so the EAS `production` profile must set it. An unknown value throws.
- In Stage B, add `updates.enabled` from `process.env.ONSTAR_OTA === '1'` (keeps Gradle APK on its embedded bundle).

**`eas.json`** (written on `feat/ios-app-config`):

```json
{
  "cli": {
    "version": ">= 19.1.0",
    "appVersionSource": "remote"
  },
  "build": {
    "base": {
      "node": "24.23.0",
      "ios": { "image": "sdk-57" }
    },
    "development": {
      "extends": "base",
      "developmentClient": true,
      "distribution": "internal",
      "environment": "development",
      "env": { "APP_VARIANT": "development" }
    },
    "preview": {
      "extends": "base",
      "distribution": "store",
      "autoIncrement": true,
      "environment": "preview",
      "env": { "APP_VARIANT": "staging" }
    },
    "production": {
      "extends": "base",
      "distribution": "store",
      "autoIncrement": true,
      "environment": "production",
      "env": { "APP_VARIANT": "production" }
    }
  }
}
```

(`channel`, `ONSTAR_OTA` and the `submit` section are added later: with `expo-updates` in Stage B, and once the App Store Connect records exist.)

**Environment variables — one source per platform (R9):**

| Variable | GitHub repo var (Android APK) | EAS env `development` | EAS env `preview` | EAS env `production` |
|---|---|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | `STAGING_SUPABASE_URL` | staging | staging | production (later) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `STAGING_SUPABASE_ANON_KEY` | staging | staging | production (later) |
| `EXPO_PUBLIC_STREAM_CUSTOMER_CODE` | `STREAM_CUSTOMER_CODE` | same | same | same |
| `EXPO_PUBLIC_CATALOGUE_SOURCE` | `live` | `live` | `live` | `live` |

### 4.2 Credentials: what you create, in order

Everything runs from Windows.

1. Confirm store name "OnStar TV" (D2 ✅). Apple enrollment in progress (D1 ✅ — client org).
2. The Account Holder invites Preetham as Admin.
3. Create the Expo organization and add Preetham. Run `npx eas-cli@latest init` → adds `extra.eas.projectId`.
4. Register bundle IDs: `com.onstartv.app.dev`, `com.onstartv.app.staging`, `com.onstartv.app`.
5. Create App Store Connect app records for staging and production. Note each `ascAppId`.
6. Create the App Store Connect API key (Account Holder requests access first, then App Manager role [U]). Download the `.p8` once; record Issuer ID and Key ID. Store in team password manager, never in git.
7. Run `npx eas-cli@latest credentials:configure-build -p ios -e preview` once, interactively. Repeat for `development` and later `production`. **Decline the push key.**
8. Upload the API key to EAS: `npx eas-cli@latest credentials -p ios`.
9. Create an Expo access token → GitHub repo secret `EXPO_TOKEN`.
10. Set EAS environment variables in Expo dashboard or `eas env:create`.
11. Register test iPhones: `npx eas-cli@latest device:create`.
12. ✅ (staging; ⏳ production) In hosted Supabase → Auth → URL Configuration, add `onstar-staging://**` and `onstar-dev://**`.

### 4.3 GitHub Actions: `.github/workflows/ios-eas.yml`

✅ **Stage A (first, Android untouched):** written in [`.github/workflows/ios-eas.yml`](../.github/workflows/ios-eas.yml).

- PRs touching iOS config only generate the iOS project (`staging`). No EAS build.
- Manual runs start an EAS build for `preview` or `production`, with a "submit to TestFlight" switch (on by default).
- `scripts/check-eas-setup.mjs` stops a manual run early until `EXPO_TOKEN`, `extra.eas.projectId` and, for submit, `submit.<profile>.ios.ascAppId` exist. Non-interactive submit also needs the App Store Connect API key stored in EAS (§4.2 step 8).
- `v*` tags are not a trigger yet: add them once production is set up.
- Whether `--no-wait` works with `--auto-submit` isn't stated in Expo's docs; confirm on the first run.

⏳ **Stage B (later — adds `expo-updates` and fingerprint-based OTA):**
1. `npx expo install expo-updates`, then `eas update:configure`.
2. Add `runtimeVersion: { policy: 'fingerprint' }` to `app.config.ts`.
3. Add `updates.enabled` from `ONSTAR_OTA === '1'` (R5 — keeps Gradle APK on its embedded bundle).
4. On push to `main`: use `expo/expo-github-action/continuous-deploy-fingerprint` with `profile: preview`. Pin to a commit SHA (marked "in development" [V](https://github.com/expo/expo-github-action/tree/main/continuous-deploy-fingerprint)).

### 4.4 EAS plan and cost

| Plan | Price | iOS builds/month | Queue |
|---|---|---|---|
| Free | $0 | 15 | Low priority |
| Starter | $19/mo | $45 build credit | High priority |

Expect 4–8 iOS builds a month in Stage A → **Free tier is fine**. Move to Starter for the demo month if the low-priority queue delays the client.

### 4.5 Version and build numbers

- `expo.version` (e.g. `1.0.0`) is shared by both platforms; bump by hand in the release PR before a `v*` tag.
- iOS `CFBundleVersion`: EAS remote with `autoIncrement`, separate per bundle ID.
- Android stays on `versionCode = run_number`. Numbers don't need to match.

### 4.6 Progress and next steps (updated 2026-12-04)

**Steps 1–3 (merged, #34):** written and pass automated checks. Not yet compiled or run on a simulator or device (Xcode not installed).

**Steps 4 and 5 (merged, #35):** explicit redirect scheme, B1 and B5 are fixed with automated tests; device checks (A-02, E-01, FB-01) are still due. B4 needs no code change: a closed history row only claims leftward drags, and History is a section of the My List tab; confirm with M-02. B8 waits for OnStar TV artwork.

**Step 7 (merged, #36):** workflow written and its pull request check passed; no EAS build has run.

**B11 (merged, #37):** guests can delete their account: the `delete-account` function accepts anonymous callers, and Settings shows Delete account to guests. This replaces decision Q11 of feature 6.5. The function is deployed to staging and guest deletion was confirmed working there. Production still needs the deploy, before the app change reaches its users. D-02 on iOS is due.

**D7 (merged, #38):** a guest signing in with Google now links it to the guest account (`linkIdentity`), keeping the same user id and its data. If that Google account or its email is already registered, the viewer signs in to it instead and **the guest's data is not merged**; this can open the Google window a second time. If manual linking is turned off on the server, sign-in works as before. Redirect URLs and manual linking are set on staging (2026-12-04); production needs both too. A-04 passed on staging web in Google Chrome (2026-12-04); Safari and iOS are still due.

**D3 Sign in with Apple (merged, #40):** written, covered by automated tests only. iOS shows Apple's button above Google. A guest links Apple and keeps their data; if the Apple ID or its email already has an account, they sign in to it and the guest's data is not merged. Apple sends the name only on the first sign-in, so it is saved then. Web and Android offer no Apple sign-in, so an account that only uses Apple can't be opened there.

When an Apple account is deleted on iOS, the viewer confirms in the Apple sheet and `delete-account` revokes the app's access. The account is deleted even if revocation isn't possible (web, or Apple errors); the viewer is then told how to remove access themselves ([TN3194](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple)).

**Setup still needed, per Supabase project (needs the Apple account):**
1. Supabase → Authentication → Providers → Apple: enable it and list the bundle IDs under Client IDs (staging: `com.onstartv.app.staging`, `com.onstartv.app.dev`; production: `com.onstartv.app`). Native sign-in needs no OAuth secret.
2. Create a Sign in with Apple key (`.p8`) in the Apple Developer account.
3. Set the function secrets `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` and `APPLE_CLIENT_IDS` (the same bundle IDs, comma-separated). Never commit the key.
4. Deploy `delete-account` again.

**Step status:**

| Step | Task | Needs Apple enrollment? | Status |
|---|---|---|---|
| 1 | Create `app.config.ts` with 3 variants + R10 test | No | ✅ #34 |
| 2 | Create `eas.json` | No | ✅ #34 |
| 3 | `npx expo install expo-dev-client` | No | ✅ #34 |
| 4 | Fix `makeRedirectUri` to pass `scheme` explicitly (`src/features/sign-in/auth-actions.ts`) | No | ✅ #35 |
| 5 | Fix Bug B1 (photo picker), B4 (history swipe), B5 (VoiceOver errors), B8 (replace Expo template icon) | No | 🟡 B1, B5 fixed; B4 no change; B8 needs artwork |
| 6 | `eas init` + credentials setup (§4.2) | **Yes** | ⏳ Waiting on accounts |
| 7 | Create `.github/workflows/ios-eas.yml` Stage A | No (can write ahead, run after step 6) | ✅ #36; no build run yet |
| 8 | First `development` + `preview` builds, TestFlight internal | Yes | ⏳ |
| 9 | Device test pass §6 | Yes | ⏳ |

Next: step 6 once the accounts exist, then the Sign in with Apple setup above.

---

## 5. Development and testing without a Mac

| Need | Windows answer |
|---|---|
| Run on an iPhone | EAS `development` build (dev client), installed by link or QR. Run `npx expo start` on the PC. |
| iOS Simulator | None on Windows [V]. Use real phones. |
| JS debugging | React Native DevTools from Metro (`j`) in Chrome [U] |
| Native logs and crashes | TestFlight crash reports in App Store Connect. `idevicesyslog` on Windows [U]. |
| Instruments (memory) | None. Use the soak test (P-17). Rent a cloud Mac only if B2 reproduces and needs profiling, or to edit the Icon Composer `.icon`. |

**Devices** (SDK 57 minimum is iOS 16.4 [V]):

| Device | iOS | Purpose |
|---|---|---|
| iPhone 15 or 16 (Dynamic Island) | iOS 26 (latest) | Main device and safe areas |
| iPhone SE 2nd/3rd gen or iPhone 11 (home button, low RAM) | 16.4–18.x | Oldest OS, memory soak (B2), layout without notch |

---

## 6. Feature parity test checklist

Run on a **staging TestFlight** build against staging Supabase. "Pass" means it behaves as the APK does.

| ID | Flow | Steps | Pass criteria |
|---|---|---|---|
| C-01 | Cold install | Install from TestFlight and open | Native → JS splash, no white flash. Onboarding posters show. |
| A-01 | Guest Skip | Tap Skip | Anonymous session. Taste picker or Home. No error. |
| A-02 | Google sign-in | Google → choose account | System sheet shows "OnStar TV". Signed in within ~5 seconds. |
| A-03 | Cancel Google | Open sheet → Cancel | Back on Sign in, no error. |
| A-04 | Guest → Google (`linkIdentity`) | As a guest, save to My List, then sign in with Google | ✅ Web, Chrome (2026-12-04). ⏳ Safari, iOS. My List data carries over (D7). Record what happens to the guest row. |
| T-01 | Taste picker | Pick, then Continue | Rails reflect picks. Errors announced by VoiceOver. |
| H-01 | Home rails | Scroll rails, hero, See all | All rails load. Hero pauses on touch. |
| H-02 | Tabs and safe area | Every tab | Tab bar clears home indicator. Nothing under Dynamic Island. |
| F-01 | For You | Swipe 30 cards quickly | No stutter or black frames. One card per swipe. |
| F-02 | Feed edges | Overscroll at both ends | Video doesn't restart or freeze. End card shows. |
| P-01 | Play within 2 seconds | Open episode on Wi-Fi and 4G | First frame ≤ 2s on Wi-Fi. |
| P-02 | Resume | Watch to 1:23, force-quit, Continue watching | Resumes at 1:23 ±2s. |
| P-03 | Episodes sheet | Open, pick EP 5, drag down | EP 5 plays. Sheet dismisses without home gesture. |
| P-04 | Locked episode | Tap locked episode | "Coming soon" sheet. **No purchase or web link.** |
| P-05 | Up next | Let episode end | Countdown, then next episode. |
| P-06 | Silent switch | Silent on, play unmuted | Matches the B3 decision. |
| P-07 | Background | Play, Home, return | Pauses in background. No PiP. |
| P-08 | AirPlay | Control Center → AirPlay | Streams to external display (D8 ✅ Allow). |
| P-09 | VoiceOver Up next | VoiceOver on, episode ends | No countdown. Play now is focusable and announced. |
| M-01 | My List | Save, edit, remove, force-quit | Survives restart. |
| M-02 | History | Swipe a row to delete. Edge-swipe from a row. | Row deletes. Back still works (B4). |
| N-01 | Notifications | Tap each type | Right episode, series or Home. Marked as seen. |
| S-01 | Settings | Quality High, Data saver, cellular | Capped label on cellular, full on Wi-Fi. |
| E-01 | Edit photo, library | Choose from Library | **No library prompt (B1 fixed).** Square crop, uploads, avatar updates. |
| E-02 | Edit photo, camera | Take a photo | Camera prompt with "OnStar TV" string, then upload. |
| E-03 | Permission denied | Deny camera, try again | "Open settings" opens iOS Settings for the app. |
| K-01 | Keyboard | Feedback and Delete fields on SE | Field and button stay visible. |
| FB-01 | Feedback | Send online, then in airplane mode | Success or offline message. Both read by VoiceOver (B5 fixed). |
| A-05 | Sign in with Apple | Continue with Apple, share name | Signed in; name on Profile. |
| A-06 | Guest → Apple | As a guest, save to My List, then Continue with Apple | My List carries over. |
| D-03 | Delete, Apple user | Delete, confirm in the Apple sheet | Account removed; app no longer listed under the Apple Account's Sign in with Apple. Closing the sheet deletes nothing. |
| D-01 | Delete, Google user | Confirm → Delete | Removed server-side, back to onboarding. |
| D-02 | Delete, guest | As a guest, go to Delete account | Guest deleted, returns to onboarding. ✅ B11 fixed and confirmed on staging. ⏳ iOS. |
| G-01 | Edge-swipe back | Series, Player, Settings, Genre | Goes back. Fade acceptable (B10). |
| G-02 | Dirty-form back | Edit, then back button and edge swipe | Button prompts. Edge swipe blocked (B6, documented). |
| X-01 | Static routes | About, Help, Legal, Privacy, Terms, Refund, Contact, Search, Genre, Collection | Render, scroll, links open. |
| X-02 | Share | Share series from For You | iOS share sheet shows title and link. |
| P-17 | 15-minute soak | Mixed use on lowest-RAM phone | No crash or OOM kill. |

---

## 7. Timeline, risks, decisions and cost

### 7.1 Phases

| Phase | Work | Effort | Depends on |
|---|---|---|---|
| 0 | Apple enrollment (critical path), Expo org. D-U-N-S lookup. | 0.5 day ours + **~1–2 weeks calendar** | — |
| 1 | ✅ `app.config.ts`, R10 test, `eas.json`, `expo-dev-client`, explicit redirect scheme | 2 days | — (parallel with 0) |
| 2 | 🟡 Fixes B1, B4, B5, B8. B3 and B2 after device measurement. | 1.5–2 days | 1 |
| 3 | Credentials (§4.2). First `development` and `preview` builds. TestFlight internal. | 1 day | **0** |
| 4 | Device test pass (§6) on 2 phones | 2–3 days | 3 |
| 5 | 🟡 Stage A workflow, [`docs/ios-build.md`](ios-build.md), ADR-0001 amendment (written; guide not yet run) | 1 day | 3 |
| 6 | Client handoff on TestFlight internal | 0.5 day | 4 |
| **Total to client** | | **≈ 9–12 dev days** + Apple wait | |
| 7 (later) | Stage B: `expo-updates` + fingerprint action | 1 day | 6 |
| 8 (before store) | 🟡 B11 and D7 done. B11 guest deletion (1 day). Sign in with Apple + token revocation (1.5–2 days). D7 `linkIdentity` (0.5 day). Privacy labels, age rating. | 3–4.5 days | D3 |

### 7.2 Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Organization enrollment or D-U-N-S > 2 weeks | Medium | High | Start now. Phases 1–2 don't need Apple. |
| "OnStar TV" name refused (GM's OnStar mark) | Medium | High | Counsel check before store submission. Internal TestFlight isn't reviewed. |
| OOM kills with 4 feed players (B2) | Medium | High | Soak test. `preloadAhead: 1` on iOS. |
| Redirect not allowlisted for `onstar-staging` / `onstar-dev` | High at first | Medium | §4.2 step 12. Run A-02 on first build. |
| External beta or store review rejects for 4.8 or 5.1.1(v) | Medium | Medium | Internal TestFlight for client. B11 and Sign in with Apple before any reviewed build. |
| `app.config.ts` changes the APK | Low | High | R10 test + diff of `npx expo config --type public`. |
| Template icon shown to client (B8) | High | Medium | Fix B8 before first client build. |
| IAP reshapes coins and VIP | Certain (production) | High | Flag to client now. No web checkout links on iOS. |
| Apple's April 2027 SDK rule | Certain | Medium | Upgrade SDK in Q1 2027. |

### 7.3 Cost summary

| | One-time | Recurring |
|---|---|---|
| Apple Developer Program | — | **$99/year** [V] |
| EAS Build + Update | — | **$0** (Free) or **$19/mo** (Starter) [V] |
| GitHub Actions (Linux triggers only) | — | ≈ $0 |
| Test iPhones (if needed) | Varies | — |
| Cloud Mac (fallback only — B2 profiling or icon editing) | — | ≈ $25–50/mo, only when needed |
| Trademark/naming review | Counsel time | — |

---

## Open questions for client

1. **Apple:** what is the exact legal name of the company? D-U-N-S number? Domain email and public website? Who signs Apple's agreements?
2. **Name:** has the client's counsel checked "OnStar TV" against General Motors' OnStar mark?
3. **Expo:** is there an existing Expo account or organisation? Who owns it?
4. **Supabase:** what's in the hosted staging Redirect URLs allowlist? Are anonymous sign-ins and manual linking enabled?
5. **Identifiers:** should the APK move to `com.onstartv.app.staging` / `onstar-staging`? (Testers uninstall and reinstall once.)
6. **Artwork:** is there OnStar TV icon and splash art? Both platforms currently show Expo template defaults (B8).
7. **Devices:** which iPhones and iOS versions does the team and client have?
8. **Client access:** which client email(s) should be invited as App Store Connect users (Marketing role)?
9. **Content rights:** written rights for the demo series and Mixkit clips?
10. **iPad:** is iPhone-only (`supportsTablet: false`) acceptable?
11. **Payments:** when will coins and VIP go live? That sets when IAP work starts.
12. **AirPlay (D8 ✅ Allow):** confirm content rights permit streaming to external displays (Apple TV etc.).
