[![React Native](https://img.shields.io/badge/React%20Native-TypeScript-7F77DD?style=flat)](https://reactnative.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-5.0-1D9E75?logo=typescript&logoColor=white&style=flat)](https://typescriptlang.org) [![CI](https://img.shields.io/github/actions/workflow/status/Syzygy-Hub/syzygy-example-rn/ci.yml?label=ci&style=flat)](https://github.com/Syzygy-Hub/syzygy-example-rn/actions/workflows/ci.yml) [![Version](https://img.shields.io/badge/version-3.5.0-D85A30?style=flat)](https://github.com/Syzygy-Hub/syzygy-example-rn/releases) [![License](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Syzygy-Hub/.github/main/brand/assets/banners/syzygy-banner-dark-1200.png">
  <img src="https://raw.githubusercontent.com/Syzygy-Hub/.github/main/brand/assets/banners/syzygy-banner-light-1200.png" alt="Syzygy" width="600">
</picture>

# syzygy-example-rn

The [Syzygy Base template](https://github.com/Syzygy-Hub/syzygy-base-rn) 3.5.0 as an app (React Native, TypeScript), plus a **Features** screen that exercises the Syzygy libraries. Login, navigation, dependency injection, session storage and release setup are the template's.

> This is an example application. It is **not published** to any package registry. Its only release artefact is a GitHub Release.

## Features screen

Sign in, then tap **Features**. Everything runs against fakes inside the app: no keys, no server, no network.

| Section | What it shows | Libraries |
|---|---|---|
| Networking | A request that succeeds, a server error and Retry | Services `FetchNetworkClient`, UI `ErrorStateView` |
| Token refresh | Expire the token, send five requests at once: one refresh, all succeed | Services `JWTAuthProvider`, `AuthenticatedNetworkClient` |
| Events | Publish an event and see what the subscriber received | Core `EventBus` |
| State | A counter | Core `StateStore` |
| Streaming | A reply that appears word by word, with Cancel | AI `OpenAICompatibleProvider` with a fake transport |
| Theme | System, light, dark and a custom light and dark theme | UI `SyzygyThemeProvider`, `copyWith` |

The logic is in [`src/features/features`](src/features/features), the themes in [`src/theme.ts`](src/theme.ts).

## Requirements

- iOS 15.1+, Android 7.0+ (API 24)
- Node.js 22.11+
- Xcode and Ruby with Bundler (iOS), Android Studio with JDK 17+ (Android)

## Getting started

```sh
git clone https://github.com/Syzygy-Hub/syzygy-example-rn.git
cd syzygy-example-rn
npm run ios       # installs packages, gems and pods, then runs
npm run android
```

### Demo login

A debug build with no API base URL runs in **demo mode**. Sign in with `demo@syzygy.dev` / `demo1234`. The fake login server is not part of release bundles: a release build without a base URL refuses login with "API base URL not configured".

To use your own server, set the URLs in [`src/config/environment.ts`](src/config/environment.ts). The requests it must answer are listed in the [Base README](https://github.com/Syzygy-Hub/syzygy-base-rn#connect-your-server).

## Release

This app keeps the template's release setup: R8 on Android (the release build is unsigned until you provide your own key), no development team on iOS, and no logs in release builds.

## Checks

```sh
npm run typecheck
npm run lint
npm test
```

## Library compatibility

| Example release | Foundation | Core | Services | AI | UI | Status |
|---|---|---|---|---|---|---|
| 3.5.0 | 3.5.0 | 3.5.0 | 3.5.0 | 3.5.0 | 3.5.0 | Current |
| 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | Previous release |
| 1.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | Older |

See [CHANGELOG.md](CHANGELOG.md).

## Versioning and release

This example versions independently of the Syzygy libraries. Releases are tagged with bare strict semver, for example `3.0.0`, with no `v` prefix. The release workflow creates a GitHub Release from the matching CHANGELOG section. Nothing is published to a registry.

## Contributing

Follow the [Syzygy contribution guide](https://github.com/Syzygy-Hub/.github/blob/main/CONTRIBUTING.md). Open a pull request against `main`.

## Security

Report security issues through the [Syzygy security policy](https://github.com/Syzygy-Hub/.github/blob/main/SECURITY.md).

## License

MIT. Copyright (c) 2026 [Ayush Kumar Sethi](https://github.com/aks5686). See [LICENSE](LICENSE).
