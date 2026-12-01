# Building and releasing the Mentell Android app

Owner-friendly steps (Play account, forms, closed test, listing text) are in the Claude Doc
"Mentell Android app: release guide". This file is the technical part.

## What it is
- Pure Java, no third-party libraries, no internet permission. minSdk 26, targetSdk 36, compileSdk 37.
- applicationId `in.co.mentell.app` (permanent once uploaded). Java package `co.mentell.app` (`in` is a Java keyword).
- Data: SharedPreferences file `mentell` on the phone only (see `Store.java`).
- Copy lives in `tools/strings.py`; run `python3 android/tools/strings.py` to regenerate `res/values*/strings.xml`.
- Payoff maths = `roadSim()` in financial/index.html; Kuruvi's 30-day bar = `compute()` in companion/companion.js.

## Build (on a machine with the Android SDK)
```
cd android
echo "sdk.dir=$HOME/Library/Android/sdk" > local.properties   # gitignored
./gradlew assembleDebug                                          # test build
MENTELL_KEYSTORE_PROPS=$HOME/MentellKeys/keystore.properties ./gradlew bundleRelease
# -> app/build/outputs/bundle/release/app-release.aab
```

## Signing (never commit any of this)
The upload key lives only on Noor's Mac in `~/MentellKeys/`:
- `mentell-upload.jks` (alias `mentell-upload`)
- `keystore.properties` with `storeFile`, `storePassword`, `keyAlias`, `keyPassword`
- the password is also in the macOS Keychain as "Mentell Play upload key"

Back the folder up (USB + private Drive). Keep Play App Signing on, so a lost upload key can be reset by Google.
`.gitignore` blocks `keystore.properties`, `*.jks`, `*.keystore` and `local.properties`.

## Each update
1. Bump `versionCode` (+1) and `versionName` in `app/build.gradle`.
2. Build `bundleRelease` with the same keystore.
3. Upload in Play Console to the track you want.

## Store screenshots (debug build only)
```
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -S -n in.co.mentell.app/co.mentell.app.MainActivity --es demo en   # or ta, hi
adb exec-out screencap -p > store/shots/home-en.png
```
`--es demo` fills sample loans and 12 days of entries; it only works in debug builds.
