# OnStar TV: Expo SDK 57 → 58 upgrade plan

Written **2026-12-04** against `main` @ `16304d4`. **Nothing has been upgraded.** No build, test or `npm` command was run for this plan: it comes from reading the docs, the published packages and this repo.

Marks used: **[Docs]** stated by Expo, React Native or Apple · **[Pkg]** read from the npm registry or published package files · **[Repo]** read from this repo · **[Check]** my inference, to be confirmed during the upgrade.

## 1. Summary

- SDK 58 is stable: released 2026-10-15 [Docs]; `expo` latest is 58.1.1 [Pkg]. It brings React Native 0.88, React 19.3 and the iOS 27 SDK.
- **Effort: about 4 to 7.5 developer days**, not counting the iOS device pass in [ios-build-plan.md](ios-build-plan.md) §6, which is due anyway.
- **Main work:** TypeScript ref types, Jest 30, regression testing of navigation, and a release APK with R8 now on.
- **`npm audit`:** SDK 58 removes `decode-uri-component`. It does **not** remove the `minimatch` finding, and Jest 30 adds tooling-only findings (§7).
- **When:** after the second iteration's features are frozen and **before** its Android APK test and the first iOS device pass, so neither is done twice. Aim to finish in February 2027.
- **Hard date:** from April 2027, App Store Connect uploads must be built with the iOS 27 SDK (§6).

## 2. Package changes

Versions are from `expo@58.1.1`'s `bundledNativeModules.json` [Pkg]. Let `expo install --fix` pick them; newer patches may exist by then.

| Package | Now | SDK 58 | Note |
|---|---|---|---|
| `expo` | ~57.0.34 | ~58.1.1 | |
| `react`, `react-dom` | 19.2.3 | 19.3.0 | |
| `react-native` | 0.86.3 | 0.88.1 | Includes the 0.87 breaking changes (§3.1) |
| `expo-router` | ~57.0.32 | ~58.0.34 | §3.2 |
| `@expo/ui`, `expo-web-browser` | ~57.0 | ~58.1.0 | |
| Other `expo-*` (apple-authentication, auth-session, constants, crypto, dev-client, device, font, glass-effect, image, image-manipulator, image-picker, linking, network, splash-screen, status-bar, symbols, system-ui, video) | ~57.0 | ~58.0.x | |
| `react-native-gesture-handler` | ~2.32.0 | **~3.3.0** | Major version. Not imported in `src/` [Repo]; still compiled into native builds |
| `react-native-reanimated` / `react-native-worklets` | 4.5.1 / 0.10.1 | 4.7.1 / 0.13.0 | Must move together. Not imported in `src/` [Repo] |
| `react-native-safe-area-context` | ~5.7.0 | ~5.11.1 | |
| `react-native-screens` | ~4.26.0 | ~4.30.1 | |
| `react-native-web`, `@react-native-async-storage/async-storage`, `typescript` | | unchanged | ~0.21.4, 2.2.0, ~6.0.3 |
| `@types/react` | ~19.2.4 | ~19.3.0 | Matches the SDK 58 default template [Pkg] |
| `jest`, `@types/jest` | ~29.7.0, 29.5.14 | **30** | "In SDK 58 and later, jest-expo requires Jest 30" [Docs] |
| `jest-expo` | ~57.0.6 | ~58.0.16 | Peer: `@react-native/jest-preset` ^0.88.1 [Pkg] |
| `eslint-config-expo` | ~57.0.2 | ~58.0.4 | |

`@supabase/supabase-js`, `@tanstack/react-query`, `zustand`, `hls.js` and `@testing-library/react-native` 14.1 need no new version for this upgrade.

`@expo/ui` and `expo-symbols` are not imported in `src/` and are now optional peers of Expo Router [Docs, Repo]. Removing them is possible, but do it as a separate change.

## 3. Breaking changes that touch this code

### 3.1 React Native 0.87 and 0.88

| Change | Effect here | Action |
|---|---|---|
| **Strict TypeScript API is the default** [Docs] | `View`, `Text` and `TextInput` as ref types now mean the component, not the instance [Pkg]. About **56 lines in 34 files** use `useRef<View>`, `Ref<Text>` and similar [Repo]. Expect type errors [Check] | Change to `ViewInstance`, `TextInstance`, `TextInputInstance`, `ScrollViewInstance`. The `react-native-legacy-deep-imports` opt-out is temporary; use it only to split the work |
| `@react-native/assets-registry` is no longer in the dependency tree [Pkg] | [resolve-asset-uri.web.ts](../src/lib/resolve-asset-uri.web.ts) imports it. Expo CLI redirects that import in Metro [Pkg], but it points at a package that is no longer installed | Use `import { AssetRegistry } from 'react-native'` (what `expo-video` 58 does) and delete `src/types/assets-registry.d.ts`. Check bundled videos on web |
| Removed: `InteractionManager`, `Touchable`, `NativeMethods`, `Modal animated`, old `StatusBar` props, boolean `keyboardShouldPersistTaps` [Docs] | No use found. `keyboardShouldPersistTaps` is already `'handled'` [Repo] | None |
| `useColorScheme()` no longer returns `'unspecified'` [Docs] | Callers compare with `'dark'` [Repo] | Typecheck only |
| New event dispatch, Android `User-Agent` change (0.88) [Docs] | No known dependency [Check] | Regression test |

### 3.2 Expo Router 58

The app's use is small: a root `Stack`, JS tabs with a custom tab bar, `useRouter`, `useFocusEffect`, `useIsFocused`, `Redirect`, `Link`. A search found **none** of the removed APIs (`initialRouteName`, `redirect`/`initialParams` on screens, `beforeRemove`, `freezeOnBlur`, the removed `expo-router/react-navigation` exports, `router.*` calls, custom routers, `expo-router/head`, `+html`, API routes) [Repo]. All five tab files are declared in the layout, which tabs now require [Repo, Docs].

| Change [Docs] | Where to look | Action |
|---|---|---|
| Navigation actions are applied after React commits; the router core was rewritten | `navigation.navigate` in [(tabs)/_layout.tsx](../src/app/(tabs)/_layout.tsx), `use-launch-redirect`, redirects in `player` and `watch`, back handling, `gestureEnabled` guards on unsaved forms | Manual regression. **Unit tests will not catch this:** they mock `expo-router` and none uses `renderRouter` [Repo] |
| JS tabs moved to a new integration; the tab bar `state` has a new type | `BottomTabBarProps`, `screenLayout` (`InactiveTabGuard`) | Typecheck, then test tab switching and keyboard order on web |
| Ancestor params are no longer copied into child routes | Dynamic routes read their own params [Check] | Test deep links and cold starts to series, player, genre, collection |
| **Async routes on by default on web** | Static export on Cloudflare with `single-page-application` fallback ([wrangler.staging.jsonc](../wrangler.staging.jsonc)). After a deploy, an open tab asking for an old chunk would likely get `index.html` instead [Check] | Keep today's behaviour: `["expo-router", { "asyncRoutes": { "web": false } }]` in `app.json`. Turn on later as its own change |
| Web safe-area insets are now always zero | `useSafeAreaInsets` and `SafeAreaView` are used widely. The app sets no `viewport-fit=cover`, so insets are probably zero on web today [Repo, Check] | Compare in iPhone Safari |
| `web.output` now defaults to `server` | `app.json` already sets `static` [Repo] | None. `apiRoutes` is not needed |
| iOS 26+ system headers | Headers are hidden everywhere [Repo] | None |
| `renderRouter` is async | Not used [Repo] | None |

### 3.3 Config files, plugin and tooling

| File | Change |
|---|---|
| `package.json` | §2. The `jest` block (preset, mappers) should carry over [Check] |
| `app.json` | `asyncRoutes` setting (§3.2) |
| `app.config.ts` | No change expected. `addGeneratedScheme` still exists in `expo-dev-client` 58 [Docs] |
| `eas.json` | `base.ios.image`: `sdk-57` → `sdk-58` (§6). `node` 24.23.0 is fine |
| `.nvmrc`, workflows | Node 24 is fine; SDK 58 needs 22.13+, 24.3+ or 26+ [Docs] |
| `plugins/with-android-release-signing.js` | The SDK 58 template's `app/build.gradle` still has the blocks the plugin patches, by reading it [Pkg]. Confirm with prebuild and a signed APK. Consider updating the test fixture to the new template |
| `src/` | Ref types and the asset registry import (§3.1) |
| Tests | Jest 30. 131 test files [Repo]. No removed matcher aliases found (`toBeCalled`, `toThrowError` and the like). `src/test-support/` mocks may need updates for new module APIs [Check] |
| `NODE_ENV` | Expo CLI now overrides it [Docs]. No script or workflow sets it [Repo] |
| Docs | `README.md`, `docs/android-apk-build.md` (Platform 37), `docs/ios-build-plan.md`, `docs/ios-status.md`, the "SDK 57" comment in `android-apk.yml` |

`expo-font` 58 has two breaking changes (`getLoadedFonts()` on iOS, web `testString`); neither is used. The changelogs of the other `expo-*` packages the app uses list no 58.x breaking changes [Pkg]. Other SDK 58 breaking changes (file system, SQLite, notifications, localization, media library) concern packages this app does not use.

## 4. Android APK

| | SDK 57 | SDK 58 |
|---|---|---|
| Minimum Android | 7 | 7 (`minSdk` 24) |
| `compileSdk` / `targetSdk` | 36 / 36 | **37** / 36 [Docs] |
| Build tools, AGP, Gradle, Kotlin, NDK | | 37.0.0, 9.2.1, 9.4.1, 2.2.0, 27.1 [Pkg] |
| **R8 (shrinking) in release** | off | **on** [Docs] |

- **R8 is the main risk:** it can remove code that only a release build misses. Keep it on and test the release APK, not a debug build. If something breaks, either add keep rules or set `enableMinifyInReleaseBuilds: false` with `expo-build-properties`.
- The workflow keeps JDK 17 (the SDK 58 EAS Android image also uses 17 [Docs]). Check that the GitHub runner provides or downloads Platform 37 [Check].
- Package name, signing key and `versionCode` scheme do not change, so the new APK should install over the current one. Test that, including that the signed-in session survives.
- Changing `package.json` and `app.json` already triggers the APK build check on the pull request [Repo].

## 5. Web export

- `npx expo export -p web` stays static. Set `asyncRoutes.web` to `false` (§3.2).
- Check: asset registry change (bundled videos), React 19.3 hydration warnings, the extra wrapper `View` that Expo Router's web safe-area provider adds [Pkg], keyboard and focus behaviour.
- `admin/` has its own dependencies, but its CI job installs the root app and uses `expo/tsconfig.base`, so run its checks too [Repo].

## 6. iOS, EAS and Apple's April 2027 rule

**The rule** [Docs: [Apple, 2026-09-09](https://developer.apple.com/news/?id=k1mtkt1k), [Submitting](https://developer.apple.com/app-store/submitting/)]: from April 2027 (no day given), uploads to App Store Connect must be built with the iOS 27 SDK or later and target iOS 15 or later. The app's minimum is iOS 16.4.

| | SDK 57 | SDK 58 |
|---|---|---|
| Minimum iOS / Xcode | 16.4 / 26.4 | 16.4 / 26.4 [Docs] |
| EAS image alias | `sdk-57` (Xcode 26.6) | `sdk-58` (`macos-tahoe-26.6-xcode-27.1`) [Docs] |

- Expo's infrastructure page lists the `sdk-58` image with **Xcode 27.1 RC**. A 27.2 image (`macos-tahoe-26.6-xcode-27.2`) also exists. Recheck at upgrade time and pin a release Xcode if the alias is still on a candidate.
- **UIScene:** the iOS 27 SDK requires it. SDK 58 prebuild generates `SceneDelegate.swift` and the manifest. This project has no committed `ios/` and its only config plugin is Android-only, so no manual change [Docs, Repo]. Test Google sign-in return, deep links (running and cold start) and background/foreground.
- **iPhone Duo:** Apple says submissions from April 2027 need iPhone Duo screenshots ([2026-10-05](https://developer.apple.com/news/?id=kkphp5qo)). The app switches to its wide layout at 768 pt on any platform [Repo]; whether the unfolded screen crosses that, and how it looks, is **not checked**. Test it on the simulator.
- **Local Mac:** the Mac used for this plan has no Node and only Command Line Tools, no Xcode. A local simulator check needs both; the SDK minimum is Xcode 26.4, and Xcode 27 is needed to see iOS 27 behaviour.
- **Accounts:** EAS builds still wait for the client's Apple and Expo accounts. The upgrade, web, Android and the iOS prebuild check do not.
- **Fallback if SDK 58 slips:** SDK 57 can be built with Xcode 27 by adding `expo-build-properties` with `ios.enableSceneSupport: true` (needs `expo` 57.0.23+; the app has 57.0.34) and moving to an Xcode 27 image [Docs: [expo.fyi](https://expo.fyi/ios-scene-lifecycle)]. Not tested here.

## 7. `npm audit`

**Method:** there is no Node on this Mac, so I resolved the proposed SDK 58 dependency tree from registry metadata with a script and sent the package versions to npm's bulk advisory endpoint. The same query on today's lockfile returned exactly the two known packages. The resolver is not npm, so **confirm with a real `npm audit` after upgrading.**

| Question | Answer |
|---|---|
| Does `expo-router` 58 remove `decode-uri-component`? | **Yes.** 58.0.34 no longer depends on `query-string`, and neither package appears in the resolved tree. No remaining advisory was found in a package that ships in the app |
| Does `@expo/fingerprint` still need `minimatch` `^10.2.6`? | **Yes.** `expo` 58.1.1 uses `@expo/fingerprint` 0.22.0, its latest release, which asks for `^10.2.6`. 10.2.6 is the last 10.x; the fixes are only in 11.x |

Expected after the upgrade, all build or test tooling [Pkg]:

- `minimatch` 10.2.6 through `@expo/fingerprint` (also asked for by other tooling).
- **New, from Jest 30:** `glob` advisories (13.0.7 through `jest-config`, `jest-runtime`, `@jest/reporters`; 10.5.0 through `test-exclude`) and `minimatch` 9.0.9 through `glob` 10.5.0.

Which `glob` versions appear depends on the Jest patch release. Do not use `npm audit fix --force`.

## 8. Steps

One branch, one pull request, with commits that can be reviewed separately. Follow the [upgrade walkthrough](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough.md) and read the [changelog](https://expo.dev/changelog/sdk-58) and [router migration guide](https://docs.expo.dev/router/migrate/sdk-57-to-58.md) again first.

1. Record a baseline on SDK 57: lint, types, tests, web export, APK size, and a few screenshots.
2. Install:

```bash
npx expo install expo@^58.0.0 --fix
```

```bash
npx expo install jest-expo jest @types/jest --dev
```

```bash
npx expo-doctor@latest
```

3. Confirm every row of §2 landed, including the dev dependencies and `@types/react`.
4. Make the config changes (§3.3) and the asset registry change.
5. Fix types, then tests:

```bash
npx tsc --noEmit
```

```bash
npx expo lint
```

```bash
npm test -- --ci
```

6. Web: export, then deploy to staging (§9).
7. Android and iOS project generation:

```bash
npx expo prebuild --platform android --clean --no-install
```

```bash
APP_VARIANT=staging npx expo prebuild --platform ios --clean --no-install
```

8. Open the pull request; require CI, the APK build and the iOS config check to pass.
9. Rebuild any development client (native code changed).
10. Re-run `npm audit` and update `docs/ios-status.md`.

**Rollback:** revert the merge. There is no database or backend change. An installed SDK 58 APK needs a new, higher-numbered build of the reverted code to replace it.

## 9. Test plan

| Check | Where | Pass |
|---|---|---|
| Lint, types, all tests, `expo-doctor` | CI | Green. Test count not lower than the baseline |
| `admin/` lint, types, tests, build | CI | Green |
| Web export and staging deploy | Chrome, Safari, iPhone Safari | Pages load directly and by navigation; no hydration errors; bundled and streamed video play |
| Navigation | Web, Android, iOS | Tabs, back, redirects, deep links, cold start, unsaved-form swipe guard, search shortcut `/` |
| Sign-in | All | Google (including guest data kept), sign out, account deletion; Sign in with Apple once set up |
| Playback | All | For You feed, series player, progress saving, background and return, memory on long scrolling |
| Profile and photos | Android, iOS | Pick, take, crop, upload |
| Splash, status bar, light and dark | Android, iOS | Same as baseline |
| **Release APK** on a real phone | Android | Fresh install and install-over; full pass with R8 on |
| iOS device pass (build plan §6), plus UIScene and iPhone Duo checks | Simulator, then TestFlight | Blocked on accounts for TestFlight |

## 10. Effort

| Work | Days |
|---|---|
| Packages, lockfile, config | 0.5 |
| TypeScript ref types and asset registry | 0.5–1 |
| Jest 30 and test fixes | 0.5–1.5 |
| Web checks and staging deploy | 0.5–1 |
| Android build, R8 fixes, phone test | 1–2 |
| iOS prebuild and simulator checks (needs Xcode) | 0.5–1 |
| Buffer for navigation regressions | 0.5 |
| **Total** | **4–7.5** |

The estimate is judgement, not measurement. The widest unknowns are R8 on Android and navigation behaviour.

## 11. Open questions

1. When is the second iteration frozen? That sets the upgrade slot.
2. Keep R8 on for the APK (recommended), or turn it off to limit changes in this upgrade?
3. Who provides a Mac with Xcode for simulator checks before the accounts exist?
4. Does iPhone Duo get its own layout work, or only a check and screenshots?

## Sources

- [SDK 58 changelog](https://expo.dev/changelog/sdk-58) · [SDK 58 beta notes](https://expo.dev/changelog/sdk-58-beta) · [SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/)
- [Upgrade walkthrough](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough.md) · [Router 57 → 58](https://docs.expo.dev/router/migrate/sdk-57-to-58.md) · [Unit testing](https://docs.expo.dev/develop/unit-testing/)
- [EAS build images](https://docs.expo.dev/build-reference/infrastructure/) · [iOS scene life cycle](https://expo.fyi/ios-scene-lifecycle)
- [React Native 0.87](https://reactnative.dev/blog/2026/08/11/react-native-0.87) · [0.88](https://reactnative.dev/blog/2026/10/19/react-native-0.88)
