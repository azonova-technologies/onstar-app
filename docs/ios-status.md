# OnStar TV: iOS status

Updated **2026-12-04** · `main` @ `342b888` · full detail in [ios-build-plan.md](ios-build-plan.md).

## Summary

- **Done:** the iOS preparation that needs no Apple or Expo account, plus guest account deletion and keeping guest data on Google sign-in (both also affect web and Android).
- **Not done:** no iOS build exists yet. The app has not been compiled or run on an iOS simulator or iPhone.
- **Main blocker:** the client's Apple Developer and Expo accounts.
- **CI:** all builds pass on the latest `main`.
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

🟡 **Sign in with Apple (D3)** is written on branch `feat/apple-sign-in`, covered by automated tests only. It needs the Apple account and the setup in build plan §4.6 before it can work.

Staging Supabase: ✅ `onstar-staging://**` and `onstar-dev://**` redirect URLs added, ✅ manual linking on, ✅ `delete-account` function deployed.

## CI on `main` (checked 2026-12-04, commit `342b888`)

| Workflow | Result |
|---|---|
| CI: app lint, types, tests, web build | ✅ Passed |
| CI: Expo Doctor | ✅ Passed |
| CI: admin lint, types, tests, build | ✅ Passed |
| Deploy staging web | ✅ Passed |
| Android APK: signed build | ✅ Passed (the GitHub Release step is skipped for this run) |

No run failed on the merges of #34 to #38. Some runs on earlier merges were cancelled when a newer merge replaced them; the latest commit passed all of the above.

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
| 🟡 Sign in with Apple (D3): written. Apple provider setup, key, function secrets, deploy and device tests (A-05, A-06, D-03) pending | Yes |
| ⏳ iOS build guide (`docs/ios-build.md`) and ADR-0001 amendment | No, though some steps stay unconfirmed until the first build |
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
- ⏳ Review the `npm audit` findings.
- ⏳ Upgrade the SDK before Apple's April 2027 build requirement.

## Status update to share

> iOS: preparation work that needs no Apple or Expo account is merged, along with guest account deletion and keeping guest data on Google sign-in. All CI builds pass on `main`. The first iOS build is waiting on the Apple Developer and Expo accounts. The Android APK will be tested once the major changes of this second iteration are complete.
