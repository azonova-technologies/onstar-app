# Android APK from GitHub Actions

Workflow: [`.github/workflows/android-apk.yml`](../.github/workflows/android-apk.yml)

The app is built on a GitHub runner with **Expo prebuild + Gradle** (no EAS account or build quota needed):

1. `npx expo prebuild --platform android --clean --no-install` generates `android/` (git-ignored, Continuous Native Generation).
2. [`plugins/with-android-release-signing.js`](../plugins/with-android-release-signing.js) patches the generated `app/build.gradle` so the `release` build uses the upload keystore, and sets `versionCode` from the run number.
3. `./gradlew app:assembleRelease` builds `arm64-v8a` + `armeabi-v7a` (real phones; emulator ABIs skipped).
4. `apksigner verify` checks the signature; the APK is uploaded as an artifact (a plain `.apk`, not a zip).

The APK uses the **staging** backend (`STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STREAM_CUSTOMER_CODE` repo variables, the same ones `deploy-staging-web.yml` uses).

## When it runs

| Trigger | Result |
|---|---|
| Push to `main` | APK artifact, kept 30 days |
| Push a tag `v*` (for example `v1.0.0`) | APK artifact **and** a GitHub Release with the APK attached. Needs the release keystore. |
| Pull request that changes the workflow, `plugins/`, `app.json`, `package.json` or `package-lock.json` | Build check only |
| Actions → Android APK → **Run workflow** | APK from any branch |

A newer push to the same branch cancels an older build that hasn't finished.

## Get the APK onto a phone

1. GitHub → **Actions** → **Android APK** → the latest green run → **Artifacts** → `onstar-<version>-build<N>-<sha>.apk`.
   (Or **Releases** for tagged builds.)
2. Copy it to the phone (or open the GitHub page in the phone's browser and download it there).
3. Open it. Android asks once to allow **Install unknown apps** for the browser or file manager.
4. Later builds install over it, because `versionCode` goes up with every run.

If the APK was **debug-signed** (file name ends in `-debug.apk`, run shows a warning), a release-signed APK can't install over it: uninstall first.

## Release signing (one-time setup)

Add four **repository secrets** (Settings → Secrets and variables → Actions → Secrets):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | The keystore file, base64 on one line |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias |
| `ANDROID_KEY_PASSWORD` | Key password (same as the keystore password for a PKCS12 keystore) |

Without them the build still succeeds, signed with the debug key and a warning. Tag builds fail without them.

**Keep the keystore and its password backed up outside the repo.** Updates to an installed app (and a future Google Play listing) must be signed with the same key.

To create a new keystore (JDK `keytool`):

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore onstar-upload.p12 -alias onstar-upload -keyalg RSA -keysize 2048 -validity 10000
```

```bash
base64 -w0 onstar-upload.p12 > onstar-upload.p12.base64.txt
```

## Build locally (optional)

Needs JDK 17 and the Android SDK (Platform 36). Same signing properties, as Gradle properties:

```bash
npx expo prebuild --platform android --clean --no-install
```

```bash
cd android && ./gradlew app:assembleRelease -PONSTAR_UPLOAD_STORE_FILE=/abs/path/onstar-upload.p12 -PONSTAR_UPLOAD_KEY_ALIAS=onstar-upload -PONSTAR_UPLOAD_STORE_PASSWORD=... -PONSTAR_UPLOAD_KEY_PASSWORD=...
```

Leave the `-PONSTAR_*` flags out to sign with the debug key.

## Sign-in on the APK

Google sign-in on Android returns to `onstar://auth/callback`. Supabase → Authentication → URL Configuration → Redirect URLs must contain `onstar://**`, or sign-in lands on the Site URL and never finishes.

## Later: Google Play

Play wants an **AAB**, not an APK: `./gradlew app:bundleRelease` with the same keystore (it becomes the upload key under Play App Signing). Change `android.package` (`com.onstartv.app`) before the first Play upload if needed. After that it can never change.
