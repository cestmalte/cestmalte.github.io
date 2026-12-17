# Travel Atlas Android app

A Trusted Web Activity (TWA): the app opens https://cestmalte.eu/explore/ full screen; that page redirects to the newest version in Chrome,
so every website update reaches the app at once. No app store update is needed for content changes.

## Builds
GitHub Actions workflow **Android app** (`.github/workflows/android.yml`) runs on every change under `android/`
and can be started by hand (Actions → Android app → Run workflow). Each run has two downloads:

- `travel-atlas-test-apk`: install on a phone by hand (allow "install unknown apps"). Signed with
  `test-keystore.jks`, which is public in this repo. **Never upload a test build to Google Play.**
- `travel-atlas-play-bundle`: the `.aab` for Google Play, signed with the upload key from repository secrets.

## Full screen needs /.well-known/assetlinks.json
Chrome only hides its address bar when https://cestmalte.eu/.well-known/assetlinks.json lists the SHA-256
fingerprint of the key that signed the installed app. It lists the test key now. After the first Play upload,
add the **app signing key** fingerprint from Play Console → Test and release → App integrity.

## Upload key (once)
    keytool -genkeypair -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
Keep `upload.jks` and its passwords somewhere safe (password manager). Then add repository secrets
(Settings → Secrets and variables → Actions): `UPLOAD_KEYSTORE_BASE64` (output of `base64 -w0 upload.jks`),
`UPLOAD_KEYSTORE_PASSWORD`, `UPLOAD_KEY_ALIAS` (`upload`), `UPLOAD_KEY_PASSWORD`.
With Play App Signing, Google keeps the real signing key; a lost upload key can be reset in Play Console.

## New website version
Change `/v0.X/` in `explore/index.html` (3 places). The app follows on its own; no app update needed.
Only for changes to the app shell itself: raise `versionCode` by 1 and set `versionName` in `app/build.gradle`.
