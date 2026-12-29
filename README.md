[![React Native](https://img.shields.io/badge/React%20Native-TypeScript-7F77DD?style=flat)](https://reactnative.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-5.0-1D9E75?logo=typescript&logoColor=white&style=flat)](https://typescriptlang.org) [![CI](https://img.shields.io/github/actions/workflow/status/Syzygy-Hub/syzygy-example-rn/ci.yml?label=ci&style=flat)](https://github.com/Syzygy-Hub/syzygy-example-rn/actions/workflows/ci.yml) [![Version](https://img.shields.io/badge/version-3.5.7-D85A30?style=flat)](https://github.com/Syzygy-Hub/syzygy-example-rn/releases) [![License](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Syzygy-Hub/.github/main/brand/assets/banners/syzygy-banner-dark-1200.png">
  <img src="https://raw.githubusercontent.com/Syzygy-Hub/.github/main/brand/assets/banners/syzygy-banner-light-1200.png" alt="Syzygy" width="600">
</picture>

# syzygy-example-rn

A full app (React Native, TypeScript) on the Syzygy libraries, built on the [Syzygy Base](https://github.com/Syzygy-Hub/syzygy-base-rn) skeleton: sign-in, a home screen, an activity list, settings and a **Demo mode** that needs no server, plus a **Showcase** of every library.

> This is an example application. It is **not published** to any package registry. Its only release artefact is a GitHub Release.

## What is inside

| Screen | What it does | Code |
|---|---|---|
| Sign in | Email and password; in Demo mode, one button fills in the demo account | [`src/features/auth`](src/features/auth) |
| Home | A greeting from `GET /me`, and the way to every other screen | [`src/features/home`](src/features/home) |
| Activity | `GET /items` as a paged list with pull to refresh | [`src/features/activity`](src/features/activity) |
| Assistant | A chat with a streamed reply, and a tool that changes the theme | [`src/features/assistant`](src/features/assistant) |
| Showcase | "Together", then one page for each library | [`src/showcase`](src/showcase) |
| Settings | Demo mode, appearance, AI Settings, about, sign out | [`src/features/settings`](src/features/settings) |

Nothing in `src/features` uses anything in `src/showcase`.

## Demo mode

On at the first start, in debug and release builds. A server inside the app ([`src/demo`](src/demo)) then answers every request, so nothing leaves the device, and a "Demo" strip shows above every screen. Sign in with `demo@syzygy.dev` / `demo1234`.

Turn it off in Settings. That signs the demo user out, removes the demo data and uses your own server. A real session is kept, unused, while Demo mode is on.

## Assistant and AI Settings

The assistant works without a key: it then uses the demo assistant, which runs on the device. Try "dark mode". To use a real service, turn Demo mode off and open **Settings**, then **AI Settings**.

| Provider | Fields |
|---|---|
| OpenAI-style | Base URL, model, API key |
| Claude | Model, API key |
| Custom | URL, model, API key; [`customService.ts`](src/features/assistant/customService.ts) is the template to change for your service |

While Demo mode is on, the demo assistant is always used, whatever is saved. The key is kept in the Keychain or Keystore, never shown or logged, and "Remove key" deletes it. A key stored on a device can still be extracted: a production app should call its own server.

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

## Connect your server

Set the URLs in [`src/config/environment.ts`](src/config/environment.ts) and turn Demo mode off. Release builds accept `https` only. Without an address, "Sign in" says "API base URL not configured".

| Request | Answer |
|---|---|
| `POST /auth/login` with `{"email","password"}` | `{"access_token","refresh_token","expires_in"}`, or 401 |
| `POST /auth/refresh`, form fields `grant_type` and `refresh_token` | The same, or 401 to end the session |
| `POST /auth/logout` | Any 2xx |
| `GET /me` | `{"name","email"}` |
| `GET /items?page=1&page_size=20` | `{"items":[{"id","title","created_at"}],"page","page_size","total"}`; `id` is a string, `created_at` is ISO 8601 in UTC |

`/me` and `/items` get the access token as `Authorization: Bearer <token>`, over `https` only.

### Storage

Tokens and API keys are kept in the Keychain or Keystore (`react-native-keychain`). The Demo mode and appearance choices, and the AI settings without the key, are kept in ordinary storage with [`@react-native-async-storage/async-storage`](https://github.com/react-native-async-storage/async-storage), which is not encrypted and holds nothing secret.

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
