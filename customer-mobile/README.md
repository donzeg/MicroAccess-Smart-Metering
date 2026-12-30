# MicroAccess Smart Metering for Android

This private Flutter preview uses the customer API. It includes email verification, a renewable device session, PIN and optional biometric unlock, light and dark themes, meter balances, usage, purchase history, notifications and a support case list. The Buy credit tab estimates units. Customers complete payments on the web portal.

## Run the Android preview

The test phone must be connected to the same Tailscale network as the server. The private gateway listens on the server's Tailscale address at port 8443. It forwards only the customer routes used by this preview.

The build configuration at `~/.config/msm-mobile/android.json` contains the HTTPS origin in `MSM_API_ORIGIN` and the Base64-encoded **public** certificate in `MSM_TEST_CERT`. Keep the gateway's private key outside the project and APK. Rebuild the app when the test certificate changes.

From this directory, use the following commands.

```sh
flutter pub get
flutter analyze
flutter test
flutter build apk --release --dart-define-from-file="$HOME/.config/msm-mobile/android.json"
```

The Android preview uses the local debug signing key. Use a dedicated signing key before store distribution.

## Device testing

The integration test uses an isolated server on loopback, a sample account and a test-only code endpoint. It requires an Android device or emulator with the fixture port forwarded. The test refuses to run against the live API.

```sh
adb reverse tcp:8444 tcp:8444
flutter test integration_test/device_test.dart -d emulator-5560 --dart-define-from-file=/path/to/fixture.json
```

Use a physical phone to verify biometric enrolment and unlock. The app locks after 30 seconds in the background and on a cold start. Five incorrect PIN attempts require a new email verification. Device sessions expire after 90 days of inactivity.
