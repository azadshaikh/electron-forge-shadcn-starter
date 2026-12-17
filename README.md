# Electron Forge Shadcn Starter

[![Desktop checks](https://github.com/azadshaikh/electron-forge-shadcn-starter/actions/workflows/ci.yml/badge.svg)](https://github.com/azadshaikh/electron-forge-shadcn-starter/actions/workflows/ci.yml) [![MIT license](https://img.shields.io/badge/license-MIT-orange)](LICENSE)

**Start with a working desktop app. Bring your own brand and build your first feature.**

Open two windows, change the theme in one, and watch them both update. Remap a shortcut, search for a setting, or open a native file picker. Each example shows how a React interface talks to Electron through a typed, sandboxed bridge.

Built with **Electron Forge 8**, **React**, **TypeScript**, **Vite**, **Tailwind CSS** and **shadcn/ui**. The examples run offline after installation, with no account or backend required.

[Run locally](#run-locally) · [Explore the app](#explore-the-app) · [Make it yours](#make-it-yours) · [Build and test](#build-and-test)

![Forge Starter on Windows with the resizable sidebar, quick actions and runtime versions](docs/images/overview.png)

## What you get

| Desktop shell | Search and shortcuts | Preferences |
| --- | --- | --- |
| Resize the sidebar, use native menus and reopen windows at their saved size. Route [deep links](docs/development.md#test-deep-links) to an existing instance. | Search pages, settings and actions. Record new shortcuts with conflict detection, per-action resets and an optional global binding. | Share theme, language and behavior across windows. Extend four [searchable settings pages](docs/settings.md) with consistent forms. |
| **Native integrations** | **Your brand** | **A tested bridge** |
| Try notifications, clipboard access, file dialogs, close-to-tray and launch at sign-in on supported platforms. | Supply one SVG, set two brand colors and generate icons and a URL scheme. Preview a rename with a dry run. | Generate TypeScript bindings from [one schema](schemas/desktop.eipc). Keep Node.js out of the renderer with context isolation, a sandbox and validated commands. |

## Run locally

Use Node.js 24 LTS (24.15+) or 26+, npm 11 and a desktop session.

```sh
git clone https://github.com/azadshaikh/electron-forge-shadcn-starter.git
cd electron-forge-shadcn-starter
npm ci
npm start
```

**Try it in two windows.** Choose **New window**. Choose **View → Search…** or press **Ctrl+K**, type `language` and press **Enter**. Switch to Spanish and see both windows change. Use **Ctrl+,** to return to Settings. On macOS use **Command** in place of **Ctrl**.

**Preview the production build.** Quit the dev app, then run `npm run preview`. Forge rebuilds the desktop app and opens it with a fresh temporary profile. Quit the preview to discard its settings.

## Explore the app

| Find a page or run an action | Change preferences across windows |
| --- | --- |
| [![Search with Escape, arrow keys and Enter](docs/images/search.png)](docs/images/search.png) | [![General settings and the version link to Updates](docs/images/settings.png)](docs/images/settings.png) |
| **Catch conflicting shortcuts** | **Preview your brand in dark mode** |
| [![Shortcut editor identifying a conflicting binding](docs/images/shortcuts.png)](docs/images/shortcuts.png) | [![Dark appearance with primary and secondary buttons](docs/images/appearance.png)](docs/images/appearance.png) |

## Make it yours

The starter and your product have separate versions. Setup gives your app its own identity and starts it at `0.1.0`. Later rebrands preserve that identity and version.

1. Run `npm run setup` once in a **new product checkout** to set its name, app ID, URL scheme, repository and author. [Record the starter revision](docs/upstream.md) for future upgrades.
2. Choose [native features](app.config.json) and replace the [Overview](src/renderer/overview.tsx) and [example pages](src/renderer/screens.tsx). Keep the [shared settings layout](docs/settings.md#adding-a-page).
3. For an existing app, preview the change with a square SVG and your brand colors.

```sh
npm run rebrand -- --name "North Studio" --logo ./north.svg --primary "#1666bd" --secondary "#eef4fc" --dry-run
```

Review the preview, then omit `--dry-run` to apply it. To change only the [brand colors](docs/rebranding.md#primary-and-secondary-colors), supply just `--primary` and/or `--secondary`. Name-based deep links follow the new name, so the example becomes `northstudio://settings`. Use `--scheme` for a custom prefix. See the [rebranding guide](docs/rebranding.md) for profile preservation and [deep-link registration](docs/development.md#test-deep-links) for Windows testing.

## Build and test

| Command | What it does |
| --- | --- |
| `npm run branding:check` | Verify product metadata, the HTML title and generated icon files |
| `npm run check` | Verify branding, generate IPC, check types and formatting, lint and run unit and component tests |
| `npm run test:dev` | Check the rendered desktop, IPC, navigation and reload in a real Forge development window |
| `npm run test:desktop` | Test a temporary package and profile, report launch timing and renderer JavaScript sizes |
| `npm run profile:memory` | Profile 300 window lifecycles. Add `-- 500 --visible` to [exercise visible windows](docs/performance.md#visible-windows) |
| `npm run preview` | Build and open the production app with DevTools off and a disposable profile |
| `npm run package` | Build an unpacked application with production fuses |
| `npm run make` | Produce distributables for this host and write `out/make/SHA256SUMS` |

[Development and testing](docs/development.md) covers hot reload and the test sequence. The [performance review](docs/performance.md) explains what loads at startup, how development caches expire and what to measure before release.

### Distribution

The [starter releases](https://github.com/azadshaikh/electron-forge-shadcn-starter/releases) contain source code. Run `npm run make` on each target OS to produce packages for your app.

| Windows | macOS | Linux |
| --- | --- | --- |
| MSIX and portable ZIP | DMG and ZIP | DEB, RPM and Flatpak |

The [CI workflow](.github/workflows/ci.yml) tests development and packaged windows on Windows, macOS and Linux. Run **Desktop checks** manually to exercise [disposable installations](docs/releases.md#testing-installers) too. Check the [release checklist](docs/roadmap.md#release-readiness) for outstanding verification. Each product configures its own [signing, notarization and publication](docs/releases.md). Automatic updates require a supported installation and a configured HTTPS feed. Apps with editable documents can [save or cancel before an update restart](docs/releases.md#protecting-unsaved-work). Portable Windows builds update manually. Linux uses the system package manager or Flatpak.

## Documentation

- [Product requirements and acceptance criteria](docs/prd.md) · [Roadmap](docs/roadmap.md)
- [Architecture](docs/architecture.md) · [Security model](docs/security.md) · [Desktop behavior](docs/desktop.md)
- [Reference projects and dependency choices](docs/decisions.md) · [Upstream review](docs/upstream.md)

## License

This independent community starter is available under the [MIT License](LICENSE). Keep the copyright and license notice when reusing the starter. See [third-party notices](THIRD_PARTY_NOTICES.txt) for bundled dependencies.
