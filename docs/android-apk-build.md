# Android APK from GitHub Actions

Workflow: [`.github/workflows/android-apk.yml`](../.github/workflows/android-apk.yml)

The app is built on a GitHub runner with **Expo prebuild + Gradle** (no EAS account or build quota needed):

1. `npx expo prebuild --platform android --clean --no-install` generates `android/` (git-ignored, Continuous Native Generation).
2. `./gradlew app:assembleRelease` builds `arm64-v8a` + `armeabi-v7a` (real phones; emulator ABIs skipped), signed with the template's **debug key**, with `versionCode` from the run number.
3. The APK is uploaded as an artifact (a plain `.apk`, not a zip).

It is the **staging** app (`APP_VARIANT=staging`: "OnStar TV Staging", `com.onstartv.app.staging`) on the **staging** backend. It installs next to the production app. It is for testers only; store builds are made by EAS from the `production` branch ([ios-eas.yml](../.github/workflows/ios-eas.yml)).

## When it runs

| Trigger | Result |
|---|---|
| Push to `main` | APK artifact, kept 30 days |
| Pull request that changes the workflow, `plugins/`, `app.json`, `package.json` or `package-lock.json` | Build check only |
| Actions → Android APK → **Run workflow** | APK from any branch |

A newer push to the same branch cancels an older build that hasn't finished.

## Get the APK onto a phone

1. GitHub → **Actions** → **Android APK** → the latest green run → **Artifacts** → `onstar-staging-<version>-build<N>-<sha>.apk`.
2. Copy it to the phone (or open the GitHub page in the phone's browser and download it there).
3. Open it. Android asks once to allow **Install unknown apps** for the browser or file manager.
4. Later builds install over it, because `versionCode` goes up with every run.

Older APKs used the ID `com.onstartv.app` (now production only). Uninstall that one; it does not update to the staging app.

## Upload key (Google Play)

The keystore that used to be in the `ANDROID_*` repository secrets becomes the **Play upload key**:

1. Upload it to EAS: `npx eas-cli@latest credentials --platform android` → profile `production` → keystore.
2. After an EAS production build succeeds, delete the four `ANDROID_*` repository secrets.

**Keep the keystore and its password backed up outside the repo.**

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

Google sign-in returns to `onstar-staging://auth/callback`. The staging Supabase project's Redirect URLs must contain `onstar-staging://**`.

## Google Play

Run **Mobile EAS** on the `production` branch with platform `android`, profile `production`. It builds an AAB and uploads it as a draft to the internal testing track. Needs the app created in Play Console and a Google service account key stored in EAS. `com.onstartv.app` can never change after the first upload.
