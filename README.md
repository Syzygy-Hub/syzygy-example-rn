[![React Native](https://img.shields.io/badge/React%20Native-TypeScript-7F77DD?style=flat)](https://reactnative.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-5.8-1D9E75?logo=typescript&logoColor=white&style=flat)](https://typescriptlang.org) [![CI](https://img.shields.io/github/actions/workflow/status/Syzygy-Hub/syzygy-example-rn/ci.yml?label=ci&style=flat)](https://github.com/Syzygy-Hub/syzygy-example-rn/actions/workflows/ci.yml) [![Version](https://img.shields.io/badge/version-3.5.7-D85A30?style=flat)](https://github.com/Syzygy-Hub/syzygy-example-rn/releases) [![License](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Syzygy-Hub/.github/main/brand/assets/banners/syzygy-banner-dark-1200.png">
  <img src="https://raw.githubusercontent.com/Syzygy-Hub/.github/main/brand/assets/banners/syzygy-banner-light-1200.png" alt="Syzygy" width="600">
</picture>

# syzygy-example-rn

The [Syzygy Base](https://github.com/Syzygy-Hub/syzygy-base-rn) skeleton grown into a full React Native app for iOS and Android: sign-in, a paged list, an AI assistant, settings, and a showcase of every library feature.

> This is an example application. It is **not published** to any package registry. Its only release artefact is a GitHub Release.

## What is inside

| Screen | What it does |
|---|---|
| Sign in | Email and password, checked by your server or by the demo backend |
| Home | A greeting from `GET /me`, and links to the other screens |
| Activity | `GET /items` page by page, with relative dates and pull to refresh |
| Assistant | A chat with a streamed reply and a tool that changes the theme |
| Showcase | Every public feature of the five libraries, live |
| Settings | Demo mode, Appearance, AI Settings, app details and **Sign out** |

## Demo mode

On by default, in debug and release builds. A **Demo** badge shows on every screen, and a backend inside the app answers every request, whatever server address is set. No request leaves the device.

| Field | Value |
|---|---|
| Email | `demo@syzygy.dev` |
| Password | `demo1234` |

These are demo values only, not secrets. **Use the demo account** on the sign-in screen fills them in.

Turn Demo mode off in **Settings**. That signs the demo user out, clears the demo data and switches to your server. With no address set, sign-in says "API base URL not configured". A real session is kept while Demo mode is on and comes back when it is turned off.

## Assistant and AI Settings

The assistant works without a key: it then uses the demo assistant, which runs on the device. Try "dark mode". To use a real service, turn Demo mode off and open **Settings > AI Settings**:

| Provider | Fields |
|---|---|
| OpenAI-style | Base URL, model, API key |
| Claude | Model, API key |
| Custom | URL, model, API key |

- While Demo mode is on, the demo assistant is always used, whatever is saved.
- The key is kept in the Keychain or Keystore, never shown or logged, and **Remove key** deletes it.
- iOS keeps Keychain items after the app is deleted, so use **Remove key** first.
- A key stored on a device can still be extracted. A production app should call its own server.
- For another service, copy [`customService.ts`](src/features/assistant/customService.ts) and change the request and the two readers.

## Showcase

Each entry has a control and a visible result. Everything runs on the device, against fakes or a server inside the app.

| Page | Entries |
|---|---|
| Together | Networking, token refresh, events, state, streaming, theme |
| Foundation | IDs, time, versions, errors, load state, paging, every contract, test fixtures |
| Core | Dependency injection, configuration, event bus, flags, navigation, scheduling, state, validation |
| Services | Networking, authentication, storage, files, WebSocket, push, redaction, online and offline |
| UI | Every component with its main states, plus themes and tokens |
| AI | Chat, errors, memory, search, the three connectors, agent |

[`showcase-coverage.json`](showcase-coverage.json) lists the public names that are not shown, such as component props and plain value types, each with a reason.

## Project structure

```
App.tsx               Start-up, theme and navigation root
src/
├── di/               The composition root: every registration
├── config/           API base URLs
├── navigation/       The navigation shell
├── components/       Pieces several screens use; they adapt to large text
├── crash/, storage/  Crash hook; Keychain, Keystore and ordinary storage
├── network/, state/  Error messages for screens; the store hook
├── demo/             Demo mode: backend, badge and switch
├── features/         The app: auth, home, activity, assistant, settings
├── showcase/         One folder per page; only shows the libraries
├── testing/          Fakes shared by the tests
└── __tests__/        Unit and screen tests
android/, ios/        Native projects
```

The app starts from Base: the same folders, start-up order, crash reporting and server address rules. The files listed under `sharedWithBase` in `showcase-coverage.json` are the same as in Base apart from the app's name. Nothing in `src/features` uses `src/showcase`, so you can delete that folder, its test, its routes in `src/navigation`, and `ShowcaseImageServer` in `android` and `ios`.

Besides the libraries of Base, the app uses [`@react-native-async-storage/async-storage`](https://github.com/react-native-async-storage/async-storage) for the settings that are not secret: Demo mode, Appearance, and the AI settings without the key. It is not encrypted. Tokens and keys go to the Keychain or Keystore through `react-native-keychain`.

## Requirements

- iOS 17+, Android 10+ (API 29)
- Node.js 22.13+
- Xcode and Ruby with Bundler (iOS), Android Studio with JDK 21+ (Android; release builds fail on JDK 17)

## Getting started

1. Clone the repository:
   ```sh
   git clone https://github.com/Syzygy-Hub/syzygy-example-rn.git
   cd syzygy-example-rn
   npm install
   ```
2. This version needs the 3.5.7 libraries, and the project still pins 3.5.0. Until 3.5.7 is published, install local copies of the five libraries over them, as the [Base README](https://github.com/Syzygy-Hub/syzygy-base-rn#before-357-is-published) describes. A later `npm install` goes back to the pins.
3. Run the app, and choose **Use the demo account**:
   ```sh
   bundle install && (cd ios && bundle exec pod install)
   npx react-native run-ios
   npx react-native run-android
   ```

## Connect your server

Set the addresses in [`src/config/environment.ts`](src/config/environment.ts) (`development` for debug builds, `production` for release builds; `https` only, but debug builds also accept `http` to `localhost` and `127.0.0.1`), then turn Demo mode off. The server answers:

| Request | Answer |
|---|---|
| `POST /auth/login` with JSON `email`, `password` | `{"access_token","refresh_token","expires_in"}`; 400, 401 or 403 when refused |
| `POST /auth/refresh` with form fields `grant_type=refresh_token`, `refresh_token` | The same fields; 400 or 401 signs the user out |
| `POST /auth/logout` | Any answer; the device is signed out either way |
| `GET /me` | `{"name","email"}` |
| `GET /items?page=1&page_size=20` | `{"items":[{"id","title","created_at"}],"page","page_size","total"}`, newest first |

`/me` and `/items` get `Authorization: Bearer <access token>` over `https`. `id` is a string and `created_at` is ISO 8601, for example `2026-12-30T10:00:00Z`.

## Release

- **Android:** R8 is on, and the release build is unsigned until you provide your own key.
- **iOS:** choose your team under **Signing & Capabilities**; the project ships without one.
- Release builds write no logs and accept only an `https` server address. Plain `http` works only to the device itself, for the showcase pictures and a local AI service.
- Demo mode is part of release builds. For a real app, remove `src/demo` and the switch in Settings.

## Checks

```sh
npm run typecheck
npm run lint
npm test
```

The tests open every showcase entry and use its first control. The [example check](https://github.com/Syzygy-Hub/.github/tree/main/engineering/tooling/example-check) reports a public feature that is not shown and a shared file that differs from Base.

## Library compatibility

Version 3.5.7 needs the 3.5.7 libraries; its row is added when it is released. The table format is in the [example apps standard](https://github.com/Syzygy-Hub/.github/blob/main/engineering/standards/example-apps-standard.md#4-compatibility-table).

| Example release | Foundation | Core | Services | AI | UI | Status |
|---|---|---|---|---|---|---|
| 3.5.0 | 3.5.0 | 3.5.0 | 3.5.0 | 3.5.0 | 3.5.0 | Latest release |
| 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | Earlier release |
| 1.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | 3.0.0 | Earlier release |

## Versioning and release

This example versions independently of the Syzygy libraries. Releases are tagged with bare strict semver, for example `3.5.0`, with no `v` prefix. The release workflow creates a GitHub Release from the matching CHANGELOG section. Nothing is published to a registry.

## Contributing

Follow the [Syzygy contribution guide](https://github.com/Syzygy-Hub/.github/blob/main/CONTRIBUTING.md). Open a pull request against `main`.

## Security

Report security issues through the [Syzygy security policy](https://github.com/Syzygy-Hub/.github/blob/main/SECURITY.md).

## License

MIT. Copyright (c) 2026 [Ayush Kumar Sethi](https://github.com/aks5686). See [LICENSE](LICENSE).
