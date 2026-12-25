[![React Native](https://img.shields.io/badge/React%20Native-TypeScript-7F77DD?style=flat)](https://reactnative.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-5.0-1D9E75?logo=typescript&logoColor=white&style=flat)](https://typescriptlang.org) [![CI](https://img.shields.io/github/actions/workflow/status/Syzygy-Hub/syzygy-example-rn/ci.yml?label=ci&style=flat)](https://github.com/Syzygy-Hub/syzygy-example-rn/actions/workflows/ci.yml) [![Version](https://img.shields.io/badge/version-3.0.0-D85A30?style=flat)](https://github.com/Syzygy-Hub/syzygy-example-rn/releases) [![License](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Syzygy-Hub/.github/main/brand/assets/banners/syzygy-banner-dark-1200.png">
  <img src="https://raw.githubusercontent.com/Syzygy-Hub/.github/main/brand/assets/banners/syzygy-banner-light-1200.png" alt="Syzygy" width="600">
</picture>

# syzygy-example-rn

A React Native example app (TypeScript) that composes all five Syzygy layers and Base through one Core DI Container, with a demo login.

> This is an example application. It is **not published** to any package registry. Its only release artefact is a GitHub Release.

## Purpose

This example shows how to compose the Syzygy layers in a React Native app: one DI container, one navigation stack and a demo login that lets a reader reach every screen. It is a reference for wiring Foundation, Core, Services, AI and UI together on iOS and Android.

## Layers demonstrated

| Layer | Where it is shown | Status |
|---|---|---|
| Foundation | Features screen: `new SyzygyID<T>(...)`, `equals` | Implemented |
| UI | Features screen: `PrimaryButton`, `CardView`, `ProgressBar`. Theme: `SyzygyThemeProvider` | Implemented |
| Core | Features screen: `ConfigRegistry.get(ConfigKey)`, `InMemoryFeatureFlagProvider.value(FeatureFlag)`. Container: `src/di/AppModule.ts` | Implemented |
| Services | Features screen: `InMemoryStorageProvider.set` / `get`, `TypeError`. Network and auth providers registered in `src/di/AppModule.ts` | Implemented |
| AI | Features screen: `LLMProvider.complete`, `LLMRequest`, `LLMResponse`, `AIError`, with an offline provider in the app | Implemented |
| Base | Composition root in `src/di/AppModule.ts` and navigation in `src/navigation/AppNavigator.tsx` | Implemented |

## Example screens

Login, Home and Features share one React Navigation stack.

- **Login** signs in with the demo account (see Demo login). Wrong credentials show an error.
- **Home** shows the signed-in user's email, with **Open Features** and **Log out**.
- **Features** demonstrates each layer with public APIs only and no API keys. The AI demo uses the offline provider at `src/features/features/data/OfflineLLMProvider.ts`.
- **Log out** clears the session and returns to Login.

## Demo login

This example is not connected to a backend. The demo login ships in all build types, including release builds. It is not real authentication: it accepts one fixed account and keeps the session in memory only. It is the only working login path in this release.

| Field | Value |
|---|---|
| Email | `demo@syzygy.example` |
| Password | `demo-password` |

These are demo values only, not secrets. The flag is `USE_DEMO_LOGIN` in `src/di/AppModule.ts`. Its default is `true`, which selects the demo login.

## Not included

- A backend. The demo login is the only working login path in this release. Registration, token refresh and real API calls are not implemented.
- A production AI provider. The AI demo answers from the offline provider in the app.
- UI tests, instrumented tests and native smoke builds. They are not part of this release's CI runs.

## Requirements

- Node.js 22.13 or later
- React Native 0.87
- iOS as set by `min_ios_version_supported` in `ios/Podfile`, and Xcode 16 or later
- Android 7.0 (API 24) or later, and Android Studio

## How to run

1. Clone the repository:
   ```sh
   git clone https://github.com/Syzygy-Hub/syzygy-example-rn.git
   cd syzygy-example-rn
   ```
2. Install dependencies:
   ```sh
   npm ci
   ```
3. Install iOS pods:
   ```sh
   cd ios && pod install && cd ..
   ```
4. Run the app:
   ```sh
   npm run ios      # iOS Simulator
   npm run android  # Android Emulator
   ```
5. Run the checks:
   ```sh
   npm run typecheck
   npm run lint
   npm test
   ```

## Library compatibility

This release is built against Syzygy 3.0.0. The five layers (`syzygy-foundation-rn`, `syzygy-core-rn`, `syzygy-services-rn`, `syzygy-ai-rn`, `syzygy-ui-rn`) are pinned to exactly 3.0.0 in `package.json`. The `depends_on` constraints in `syzygy.yml` are `>=3.0.0`. The compatibility table is in [example-apps-standard.md](https://github.com/Syzygy-Hub/.github/blob/main/engineering/standards/example-apps-standard.md#4-compatibility-table).

| Example release | Foundation | Core | Services | AI | UI | Status |
|---|---|---|---|---|---|---|
| 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | Current |
| 1.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | Previous release |

## Versioning and release

This example versions independently of the Syzygy libraries. Releases are tagged with bare strict semver, for example `3.0.0`, with no `v` prefix. The release workflow creates a GitHub Release from the matching CHANGELOG section. Nothing is published to a registry.

## Contributing

Follow the [Syzygy contribution guide](https://github.com/Syzygy-Hub/.github/blob/main/CONTRIBUTING.md). Open a pull request against `main`.

## Security

Report security issues through the [Syzygy security policy](https://github.com/Syzygy-Hub/.github/blob/main/SECURITY.md).

## License

MIT. Copyright (c) 2026 [Ayush Kumar Sethi](https://github.com/aks5686). See [LICENSE](LICENSE).
