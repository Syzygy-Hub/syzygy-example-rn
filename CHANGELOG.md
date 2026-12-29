# Changelog

All notable changes to `syzygy-example-rn` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.5.7] - 2026-12-30

### Changed (breaking)
- The app is built on the Syzygy Base 3.5.7 skeleton and needs the Syzygy libraries at 3.5.7; the pins stay at 3.5.0 until 3.5.7 is published
- Demo mode replaces the debug-only demo login: it is on by default in debug and release builds, answers every request inside the app and can be turned off in Settings
- The old Features screen is now "Together" in the Showcase, and each library's page is there too

### Added
- Activity: a paged list with pull to refresh
- Home greets the user by name, from `GET /me`
- Assistant: a chat with a streamed reply, stop, retry and a tool that changes the theme
- AI Settings: Demo, OpenAI-style, Claude or Custom, with the key in the Keychain or Keystore
- Appearance in Settings: System, Light or Dark, kept across restarts
- Dependency: `@react-native-async-storage/async-storage` 3.2.1, for settings that are not secret; it needs the `AsyncStorage_kspVersion` line in `android/gradle.properties`

### Changed
- Android builds use NDK 28.2.13676358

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

