# OnStar TV: iOS status

Updated **2026-12-04** · `main` @ `b5d38f7` · how to build: [ios-build.md](ios-build.md) · full detail in [ios-build-plan.md](ios-build-plan.md).

## Summary

- **Done:** the iOS preparation that needs no Apple or Expo account, plus guest account deletion and keeping guest data on Google sign-in (both also affect web and Android). Sign in with Apple is merged but needs setup before it can work.
- **Not done:** no iOS build exists yet. The app has not been compiled or run on an iOS simulator or iPhone.
- **Main blocker:** the client's Apple Developer and Expo accounts.
- **CI:** checks and the web deploy pass on the latest `main`; the Android APK build was still running when checked.
- **Android APK:** the first iteration was tested on a phone. This second iteration will be tested once its major development is complete and frozen.

## Completed

| Work | PR | How it was checked |
|---|---|---|
| ✅ App variants in `app.config.ts` (OnStar TV, Staging, Dev), iOS bundle IDs, iPhone only, export compliance flag | [#34](https://github.com/azonova-technologies/onstar-app/pull/34) | Automated tests |
| ✅ EAS build profiles (`eas.json`) and `expo-dev-client` | [#34](https://github.com/azonova-technologies/onstar-app/pull/34) | Automated tests. No EAS build run |
| ✅ Google sign-in returns to the matching app variant | [#35](https://github.com/azonova-technologies/onstar-app/pull/35) | Automated tests. iOS check due (A-02) |
| ✅ B1: no photo-library permission prompt on iOS | [#35](https://github.com/azonova-technologies/onstar-app/pull/35) | Automated tests. iOS check due (E-01) |
| ✅ B5: VoiceOver reads form errors | [#35](https://github.com/azonova-technologies/onstar-app/pull/35) | Automated tests. iOS check due (FB-01) |
| ✅ iOS build workflow (`ios-eas.yml`) and setup check | [#36](https://github.com/azonova-technologies/onstar-app/pull/36) | Its pull request check passed (generates the iOS project). No manual build run |
| ✅ B11: guests can delete their account | [#37](https://github.com/azonova-technologies/onstar-app/pull/37) | Function deployed to staging and confirmed working. iOS check due (D-02) |
| ✅ D7: guest data is kept on Google sign-in | [#38](https://github.com/azonova-technologies/onstar-app/pull/38) | Tested on staging web in Google Chrome (A-04). Safari and iOS due |
| 🟡 D3: Sign in with Apple on iOS, with token revocation on account deletion | [#40](https://github.com/azonova-technologies/onstar-app/pull/40) | Automated tests only. Needs the Apple account and the setup in build plan §4.6. iOS checks due (A-05, A-06, D-03) |

Staging Supabase: ✅ `onstar-staging://**` and `onstar-dev://**` redirect URLs added, ✅ manual linking on, ✅ `delete-account` function deployed.

## CI on `main` (checked 2026-12-04, commit `f207c95`)

| Workflow | Result |
|---|---|
| CI: app lint, types, tests, web build | ✅ Passed |
| CI: Expo Doctor | ✅ Passed |
| CI: admin lint, types, tests, build | ✅ Passed |
| Deploy staging web | ✅ Passed |
| Android APK: signed build | ⏳ Still running when checked. Passed on `342b888` (the GitHub Release step is skipped for that run) |

No run failed on the merges of #34 to #38. Some runs on earlier merges were cancelled when a newer merge replaced them; `342b888` passed all of the above.

## Pending

### Needs the client

| Item | Why it matters |
|---|---|
| ⏳ Apple Developer Program enrollment (organization), Azonova invited as Admin | No iOS build can be signed without it |
| ⏳ Expo organization, Azonova added | Needed for `eas init` and builds |
| ⏳ App icon and splash artwork (B8) | iOS icon still looks like the Expo template |
| ⏳ Counsel check on the "OnStar TV" name | Before store submission |
| ⏳ Content rights, including AirPlay to external screens | D8 |

The full list is under "Open questions for client" in the build plan.

### Development

| Item | Needs the accounts? |
|---|---|
| 🟡 Sign in with Apple (D3): merged (#40). Apple provider setup, key, function secrets, deploy and device tests (A-05, A-06, D-03) pending | Yes |
| 🟡 [iOS build guide](ios-build.md) and [ADR-0001 amendment](adr-0001-environments-and-release-flow.md): written; guide steps not yet run | Yes, to confirm the steps |
| ⏳ First run in a local iOS Simulator (needs a Mac with Xcode and Node) | No |
| ⏳ `eas init`, credentials, bundle IDs, App Store Connect records, `EXPO_TOKEN`, EAS environment variables | Yes |
| ⏳ First development and preview builds, TestFlight internal | Yes |
| ⏳ B3 silent-switch behaviour, B2 video player memory | Decided or measured on an iPhone |
| ⏳ B7 keyboard on small phones, B10 back-swipe feel | Test on an iPhone first |
| ⏳ Later: over-the-air updates (stage B), `v*` tag builds, in-app purchases | Yes |

B6 (edge swipe blocked on unsaved forms) and B9 (weaker offline check) are low priority and can be accepted as they are. B4 needs no code change; confirm it on a device (M-02).

### Testing

- ⏳ iOS device test pass (build plan §6).
- ⏳ Safari on web: guest to Google sign-in. A blocked sign-in window may need a second tap; not confirmed either way.
- ⏳ Android APK test of the second iteration, once development is frozen.

### Before release

- ⏳ Production Supabase: redirect URLs, manual linking, `delete-account` function.
- ⏳ App Privacy labels, age rating, privacy manifest warnings from the first upload.
- ✅ `npm audit` findings reviewed (2026-12-04, see below).
- ⏳ Clear the two remaining root-app advisories (`decode-uri-component`, `minimatch`).
- ⏳ Upgrade the SDK before Apple's April 2027 build requirement. [Plan written](sdk-58-upgrade-plan.md) (#42); no code changed.

## `npm audit` review (2026-12-04)

| | Before | After |
|---|---|---|
| Root app | 15 (1 critical, 5 high, 9 moderate) | 6 (3 high, 3 moderate), from 2 vulnerable packages |
| `admin/` | 11 (3 critical, 8 moderate) | 0 |

- **Fixed, root:** `cross-spawn`, `ws`, `zod`, `terser`, `@typescript-eslint/*` (lockfile only, `npm audit fix` without `--force`). None of these is in the web, iOS or Android bundle.
- **Fixed, admin:** the same lint and `cross-spawn` updates, and Vitest 3.2 to 4.1.12 (clears `vitest`, `@vitest/mocker`, `tinypool`). All of `admin/`'s findings were in dev tooling.
- **Left: `decode-uri-component` 0.2.2** (high; also reported as `query-string` and `expo-router`). It **is in all three app bundles**. A crafted query string could freeze the app or tab that opens it. The only call found is in a React Navigation fallback parser that Expo Router replaces with its own; a Jest test that opened and pushed URLs with malformed query strings never called it (not tried in a browser or on a device). The only patched version (0.5.1) is ESM-only and outside what `query-string` 7 accepts, and Expo Router 57 has no release without it. `expo-router` 58 drops it ([checked in the upgrade plan](sdk-58-upgrade-plan.md#7-npm-audit)), so confirm at the SDK upgrade.
- **Left: `minimatch` 10.2.6** (moderate; also reported as `@expo/fingerprint` and `expo`). Build tooling only, not in any bundle. `@expo/fingerprint` asks for `^10.2.6` and no patched 10.x exists.
- **Supabase Edge Functions** import `@supabase/supabase-js` and `aws4fetch` through Deno `npm:` specifiers, so these lockfiles and `npm audit` do not cover what they resolve at deploy.

## Status update to share

> iOS: preparation work that needs no Apple or Expo account is merged, along with guest account deletion, keeping guest data on Google sign-in and Sign in with Apple (not yet set up or tested on a device). CI checks pass on `main`. The first iOS build is waiting on the Apple Developer and Expo accounts. The Android APK will be tested once the major changes of this second iteration are complete.
