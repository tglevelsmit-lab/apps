# Smit Apps

Android apps built with Expo (React Native). Each folder is one app.

| App | Folder | Package |
|---|---|---|
| GST Billing - Invoice Maker | `gst-billing` | `com.smitchavan.gstbilling` |
| Smart To-Do & Reminders | `smart-todo` | `com.smitchavan.smarttodo` |
| Exam Prep (MPSC, SSC, RRB, Banking, GATE) | `exam-prep` | `com.smitchavan.examprep` |

## Getting the APK / AAB

Every push to `main` builds every app with GitHub Actions
(`.github/workflows/android.yml`). When a build finishes:

- **Releases → `<app>-latest`**: download `<app>.apk` to install on a phone, and
  `<app>.aab` to upload to Google Play.
- The same files are also attached to each run under **Actions → run → Artifacts**.

You can also start a build by hand: **Actions → Build Android apps → Run workflow**.

## Signing (needed for the Play Store AAB)

Add these under **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | base64 of the upload keystore (`.jks`) |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

Without them the workflow still builds a test APK, signed with a debug key.
Keep a safe backup of the keystore: every future update must be signed with it.

`versionCode` is set from the GitHub run number, so each build can be uploaded
to Play Console without editing anything.

## Working on an app locally

```bash
cd gst-billing
npm ci
npm test            # unit tests for GST maths
npx tsc --noEmit    # type check
npx expo start      # run in a development build / emulator
```
