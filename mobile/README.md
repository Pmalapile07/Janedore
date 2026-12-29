# Janedore app for Android

The app in `app-preview/` wrapped with [Capacitor](https://capacitorjs.com),
so Android Studio can build it into an installable Android app.

For now the Android app loads the live app from
https://app.janedore.co.za/app-preview/ (the Janedore-2 service on Render, under
its own address), so every change merged to the
app shows up in the Android app straight away, with no rebuild.

## First time, on your computer

You need Node.js (https://nodejs.org, the LTS version) and Android Studio.

```
cd mobile
npm install
npx cap add android
npx cap open android
```

Android Studio opens the project. Wait for it to finish "Gradle sync" (bottom
bar), pick an emulator or a phone plugged in by USB, and press Run (the green
triangle).

## Back button

`@capacitor/app` makes Android's back button and back swipe go back one
step inside the app (closing the bag, search, or the page you opened), and
only leave the app from the first screen. After pulling a change that adds
or updates a plugin, run `npm install` and `npx cap sync`.

## Scanner

`@capacitor/barcode-scanner` opens the phone's own scanner screen for QR
codes and product barcodes; the app's page uses it when it runs inside the
app, and its own web camera scanner in a browser. Camera permission is
declared in `android/app/src/main/AndroidManifest.xml`:

```
<uses-permission android:name="android.permission.CAMERA" />
```

## Building the APK without a computer

On GitHub: Actions > Build Android app > Run workflow. When the run is
finished, download janedore-android-apk from the bottom of its page. It
does the two settings below by itself.

## Settings in the Android project

The `android/` folder is created on the computer by `npx cap add android`
and is not in the repository. After creating it, make these two changes
by hand:

- `android/app/src/main/AndroidManifest.xml`: add the camera permission
  above `</manifest>`:
  ```
  <uses-permission android:name="android.permission.CAMERA" />
  ```
- `android/variables.gradle`: the scanner needs Android 8 or newer:
  ```
  minSdkVersion = 26
  ```

## App icon

The icon artwork is in `assets/` (white Janedore mark on red). To apply it,
or after changing it:

```
npm install
npm run icons
```

Then press Run in Android Studio again.

## After changing these settings

If you change `capacitor.config.json`, run `npx cap sync` and run the app
again from Android Studio.

## Good to know

- Renaming the app or changing its ID (`za.co.janedore.app`) is easiest now,
  before it's ever published.
- The app address is a free Render service, which sleeps when nobody uses it,
  so the first open after a quiet spell can take up to a minute.

## Phone notifications

The app uses Firebase Cloud Messaging (`@capacitor/push-notifications`).
`google-services.json` is the settings file for the Firebase Android app
`za.co.janedore.app` (Firebase console > Project settings > Your apps); it
holds no secrets. The GitHub build copies it, the status bar icon
(`assets/ic_stat_janedore.xml`) and the notification permission into the
Android project. Signed-in customers are asked once; their phone's token is
saved on `customers/{uid}.pushTokens`, and `server.js` `pushOrderUpdate`
sends order updates. Adding this needed a new APK; later web changes don't.
