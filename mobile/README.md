# Swiggy MiseMate Android app

This is a native Expo/React Native application in a dedicated directory. It does not render the Vite website or use a WebView. The initial mobile slice reuses the repository's typed demo personas, menu data, meal planner, nutrition engine and INR helpers.

## Current scope

Implemented screens: Home, Discover, weekly Plan, Orders, Insights, Cart/checkout and Profile/Settings. The demo app boots directly into a local student persona. Cart, plan edits/approval, local simulated orders, meal history and persona selection persist in SQLite. Demo reset clears the local database records and restores the original seed data.

The current web seed contains 19 menu items (not the 90-item bootstrap catalogue described in the original task prompt). This mobile build uses those existing 19 items and does not fabricate the missing catalogue. Food-photo files are not present in the checked-out repository, so the current native screens use local emoji illustrations instead of random remote image URLs.

This is an initial functional native app, not full parity with every web workflow. See [FEATURE_PARITY.md](./FEATURE_PARITY.md) for what is and is not implemented. Backend API mode, live provider/MCP integration, delivery/pickup operations, payments, rewards, notifications, admin and support flows remain unimplemented.

## Requirements

- Node.js 22 or newer (Expo SDK 58 supports Node 22.13+, 24.3+ and 26+).
- npm.
- For local Android builds: Android Studio, Android SDK, an emulator or device, and configured `ANDROID_HOME`.
- For EAS cloud builds: an Expo account and an EAS project association.

## Install and run

```sh
cd mobile
npm install
npm start
```

Press `a` in Expo CLI to open an Android emulator, or use:

```sh
npm run android
```

To type-check and run the focused domain tests:

```sh
npm run typecheck
npm test
```

The app's current repository selection is local demo data only. `APP_DATA_MODE=demo` is set in the EAS preview/production profiles; the placeholder `EXPO_PUBLIC_API_BASE_URL` is informational and is not currently used by the app. No production credentials are needed or included.

## Android builds

The `preview` EAS profile is configured for an installable APK:

```sh
npx eas-cli login
npx eas-cli init
npx eas-cli build --platform android --profile preview
```

`eas init` associates this app with an Expo account and writes its project ID; this repository intentionally does not invent an account or project ID.

Install the downloaded APK with:

```sh
adb install Swiggy-MiseMate.apk
```

The `development` profile is for a development client. The `production` profile currently produces an Android App Bundle (AAB), not an APK.

For a reproducible repository-local artifact, download the EAS result and place it at `mobile/artifacts/Swiggy-MiseMate.apk`. This checkout does not include an Android SDK or EAS authentication, so no APK is present or claimed as built.

## Data and safety

- SQLite schema setup and first-run seeding are versioned and idempotent.
- Cart quantities are constrained to 1–10 and totals use integer paise.
- Meal-planning and nutrition calculations use existing MiseMate domain code.
- Checkout creates a local simulated order and meal-history records only.
- The UI displays **DEMO PAYMENT — NO REAL MONEY WILL BE MOVED**.
- No cards, CVVs, UPI PINs, API secrets or production session credentials are collected or stored.
- Android background Auto-Order, push delivery, map tracking and API sessions are not part of this implementation.

## Optional future API configuration

The existing backend URL is documented in `.env.example`:

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://swiggy-misemate-api.onrender.com
```

No mobile API client or secure session transport is currently wired up; setting this value does not enable API mode.
