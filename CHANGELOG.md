# Changelog

All notable changes to `syzygy-example-rn` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.5.7] - 2026-12-30

Requires the Syzygy 3.5.7 libraries; the pins stay at 3.5.0 until 3.5.7 is published. The app now starts from the Base 3.5.7 skeleton.

### Added
- Demo mode, on by default in debug and release builds: a backend inside the app, a badge on every screen, and a switch in Settings
- Home greets the user from `GET /me`; Activity lists `GET /items` page by page
- Assistant: a chat with a streamed reply, stop, retry, and a tool that changes the theme
- AI Settings: Demo, OpenAI-style, Claude or Custom, with the key in the Keychain or Keystore
- Appearance (System, Light, Dark), kept across restarts
- Layouts for very large text: only the arrow of Back, and lists instead of segmented controls
- Showcase: every public feature of the five libraries, with a gallery of every UI component
- `showcase-coverage.json`: the files shared with Base, and the public names that are not shown, with reasons
- Tests that open every showcase entry and use its first control
- Dependency: `@react-native-async-storage/async-storage` 3.2.1, for settings that are not secret; it needs the `AsyncStorage_kspVersion` line in `android/gradle.properties`

### Changed
- Minimum iOS 17, Android API 29 and Node.js 22.13.
- Android release builds need JDK 21, because the Android Gradle Plugin 9.3 lint check does not run on JDK 17.
- **Breaking:** the Features screen is now Showcase > Together
- **Breaking:** the demo account works in release builds too, and only while Demo mode is on
- Signing out clears the user, the activity list and the chat
- The Theme card changes its own preview panel; the look of the app is set in Settings
- Android release builds allow plain `http` to the device itself, for the showcase pictures and a local AI service, and to nothing else
- Android builds use NDK 28.2.13676358
- Tokens are sent over https only: a debug build with an `http` server address does not refresh, and signs out without the token
- Debug builds accept an `http` server address only for `localhost` and `127.0.0.1`

### Removed
- **Breaking:** `demoTransport`, `resolveServer`, and the `serverConfig` and `featureDemos` dependency keys

## [3.5.0] - 2026-12-26

The app is now the Syzygy Base 3.5.0 template plus a Features screen.

### Breaking changes
- All Syzygy packages are 3.5.0 (Foundation, Core, Services, AI, UI).
- The demo account is now `demo@syzygy.dev` / `demo1234` and works in debug builds only. Release builds no longer contain a demo login and refuse to sign in until an API base URL is set.
- The session is stored in the Keychain or Keystore (`react-native-keychain`) and survives restarts; it was kept in memory only. Earlier sessions do not carry over.
- The source layout, dependency keys and startup are the template's. `USE_DEMO_LOGIN`, the old auth repositories, `ThemeSetup`, `NetworkSetup`, `StorageSetup` and `OfflineLLMProvider` are removed.
- The registered JavaScript app name is `SyzygyExample`.
- `zustand` is no longer a dependency.

### Added
- Features screen: networking with error and retry, a single token refresh for concurrent requests, events, a state store, streaming with Cancel, and theme switching with a custom theme. All of it works offline against in-app fakes.
- Android and iOS smoke builds in CI.

## [3.0.0] - 2026-10-18

### Added
- Release workflow `.github/workflows/release.yml` from the Hub's app release template. It fires on strict bare-semver tags and calls `app-release.yml@main`.
- Library compatibility table in the README.
- The demo login is documented as shipping in all build types, including release builds.

### Changed
- CI caller aligned with the Hub's React Native app CI template. Node 22 is set in CI. Triggers are push-only with tags excluded.
- Removed unused dependencies `@react-native/new-app-screen`, `axios` and `react-native-keychain`, together with the keychain patch file.
- Declared the ESLint plugins used by the Hub's `.eslintrc.json` as devDependencies.
- README rewritten to the v3.0.0 facts. The one-time rename steps are removed.
- `version` 3.0.0 in `package.json` and `package-lock.json`.

## [1.0.0] - 2026-10-16

### Added
- Home screen showing the signed-in user, with buttons to open Features and to log out
- Features screen demonstrating each layer with public APIs and no keys: Foundation (`SyzygyID`), Core (`ConfigRegistry`, `FeatureFlag`), Services (`InMemoryStorageProvider`), AI (`LLMProvider` with an offline provider written in the app) and UI (`PrimaryButton`, `CardView`, `ProgressBar`)
- Offline `LLMProvider` implementation in the app (`OfflineLLMProvider`)

### Changed
- Syzygy packages pinned to exactly 3.0.0 in `package.json` and `package-lock.json` (Foundation, Core, Services, AI, UI)
- App renamed from SyzygyBase to Syzygy Example (package `syzygy-example`, bundle and application ID `com.syzygyhub.example`)

