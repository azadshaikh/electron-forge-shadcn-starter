# Developer workflow

Work in a dedicated clone of this repository. Use an active Node.js LTS with npm and a committed package lock. Run the scaffold, builds and checks from the repository root. No database, web backend or cloud sign-in should be required.

## Workflow contract

| Action | Purpose |
| --- | --- |
| Install | Reproduce locked dependencies and generate the typed IPC boundary |
| Start | Run Forge with Vite development assets, local-only networking and live reload |
| Check | Validate schemas, TypeScript, code style, unit tests and component behavior |
| Package | Create an unpacked application for the current platform |
| Preview | Open the production package with a fresh temporary profile and production fuses |
| Smoke | Launch the packaged executable with an isolated profile, verify navigation, IPC, theme synchronization and lifecycle, then dispose of the test process |
| Make | Build native distributables. Capture checksums and the Forge manifest. |
| Release | Prepare a protected draft from tested outputs. Keep this separate from build and test commands. |

## Live development

During `npm start`, Vite refreshes the renderer as you edit the UI. Forge restarts Electron when the main bundle changes so native menus such as **View → Search…** stay in sync. A main process restart reopens the app and clears transient window state. Restart `npm start` after editing the Forge configuration itself.

## Adding a feature

1. Decide whether the feature needs the main process. Keep purely presentational state in React.
2. Add narrow schema methods and validate values in main. Keep side effects inside an isolated module with cleanup.
3. Add an accessible shadcn control, a translated label and an unsupported-platform explanation. Handle rejected promises.
4. Test the pure rules and the UI. Verify at least one packaged interaction through the real bridge. Update the capability list and record remaining manual checks.

## Platform verification

Windows needs the Windows SDK to make MSIX. Prepare macOS signing assets only for a protected release. Linux CI needs a display for desktop tests and the appropriate packaging tools and runtimes. Use a disposable user profile. Keep unattended login and notification tests off real user accounts.

On Windows, even `Notification.isSupported()` can create a Start Menu shortcut. Keep that check behind an explicit notification request. Automated checks use mocks for sender registration. See [Windows notification branding](rebranding.md#windows-notification-branding) for the manual check.

## Commands

Use Node.js 24 LTS (24.15+) or 26+ and npm 11. CI uses Node 24. For product names, primary and secondary colors and platform icons, follow the [rebranding guide](rebranding.md). `npm ci` runs the prepare script to compile `schemas/desktop.eipc` and render `assets/mark.svg` into platform icons. Use `npm start` from the root to launch Forge. Stop the process before regenerating bridge bindings.

```sh
npm audit
npm run check
npm run test:dev
npm run test:desktop
npm run make
```

Run these in order. `npm audit` checks the full lockfile. `npm run check` verifies the branding and runs type checking, Oxlint, Oxfmt and Vitest. `npm run test:dev` starts Forge with an isolated profile and a temporary loopback debugging port. Playwright waits for the visible dashboard, opens Appearance, requests a renderer reload and verifies that it can navigate back. The test closes the app and removes the profile. Ordinary launches keep debugging off. `npm run test:desktop` packages a Playwright build in a unique temporary directory with the inspector fuse enabled for that test. It uses a temporary profile, reports launch timing and renderer JavaScript sizes, then removes both the package and profile. The standalone executable under `out` stays in place. `npm run make` writes checksums after all makers succeed.

Use `npm run ipc` after schema changes and `npm run icons` after changing the mark. Edit component source under `src/renderer/components/ui` and keep `components.json` in sync with the aliases in the renderer Vite config. `npm run format` formats maintained source files.

## Production preview

Quit Forge and close any running copy of the package in `out`. Run `npm run preview`. The npm pre-script runs `npm run package` on this host. The [launcher](../scripts/preview.mjs) verifies the [production fuses](https://www.electronjs.org/docs/latest/tutorial/fuses) for the Node inspector, RunAsNode and ASAR loading, then opens the packaged executable. DevTools and hot reload are off. This command does not make an installer, sign or publish an app.

Each run starts with a temporary user data directory. Quit the application to remove it, including when the last window is hidden in the tray. **OS changes can outlive the preview.** Use a disposable OS account for login, protocol and notification checks.

## UI tests and memory profiling

The [desktop UI action](../.github/actions/desktop-ui/action.yml) runs both Playwright checks on Windows, macOS and Ubuntu before packaging in CI and before signing in the draft workflow. On macOS it checks the native application menu. The [Linux runner](../.github/actions/desktop-ui/linux.sh) starts [Xvfb](https://www.electronjs.org/docs/latest/tutorial/testing-on-headless-ci), D-Bus and Openbox. If the hosted runner [restricts user namespaces](https://documentation.ubuntu.com/release-notes/24.04/#unprivileged-user-namespace-restrictions), the script temporarily allows them for the development and temporary test executables. It leaves the Chromium sandbox enabled. The UI tests exercise an unpacked app. Installed packages still need the checks in the [release guide](releases.md).

The [lifecycle checks](../tests/desktop-lifecycle.mjs) emit Electron suspend and resume events and verify that the app saves bounds and refreshes the renderer. They leave physical power state alone. The hosted Windows runner toggles and restores its login item. The Linux test posts and activates a notification on a private D-Bus session with Dunst. The macOS updater reads an older JSON feed from loopback, encounters a 503 on a newer archive and checks again. Other hosted notification checks simulate the click. Local desktop tests avoid creating notifications because even an intercepted Windows notification can change the Start Menu shortcut.

The packaged test also quits, starts a new process against the same temporary profile and verifies that one window opens with the saved theme. It repeats the suspend and resume checks after relaunch.

Run **Actions → Desktop checks → Run workflow** on the branch under review. The workflow has three modes.

| Options | What runs |
| --- | --- |
| Both off | Development, packaged UI, production builds and [native installation checks](releases.md#testing-installers) on Windows, macOS and Ubuntu |
| Rebrand | The same three hosts [create and rename a sample product](rebranding.md#repeat-the-product-trial) before testing and packaging it |
| Memory | A [two-hour visible-window profile](performance.md#visible-windows) on Windows only. This takes precedence over rebranding. |

Each mode has its own concurrency group. A new run in the same mode on the same branch replaces the previous run.

For a longer local run, stop other builds and run `npm run profile:memory` (300 cycles) or `npm run profile:memory -- 600` (1–2,000 cycles). The test hides the windows after startup and samples memory every 25 cycles, on the final cycle and after an idle period. It saves the latest run to `.local/memory-profile.json`. Copy that file before the next run to keep a baseline. See [how to interpret the measurements](performance.md#window-lifecycle-profile).

## Development caches

Stop Forge before running another build command in the same checkout. The Forge Vite plugin recreates the root `.vite` output on start and package. Vite reuses its [dependency cache](https://vite.dev/guide/dep-pre-bundling.html#file-system-cache) under `node_modules/.vite` and automatically checks the lockfile and configuration. Keep this cache for fast restarts.

On Windows, `npm start` reuses a branded copy of Electron in `node_modules/.cache/forge-win32`. The [cache helper](../build/dev-cache.mts) refreshes the current runtime's marker and tries to remove other marked copies after seven days without use. It skips running executables, unmarked old copies, links and redirected roots. It leaves application profiles, downloads, npm's shared cache and release artifacts alone. A full `npm ci` recreates the project's `node_modules` including its caches.

See the [performance review](performance.md) for bundle measurements and profiling guidance.

## Try the showcase

Open a second window with Ctrl/Cmd+N. Change appearance and language in the first window and check the second window. Quit explicitly from the menu, reopen the app and verify the saved preferences. Try the tray preference only on desktops with a visible tray. Use a disposable OS account for protocol registration, login launch and click-through notification checks. The stock link `forgestarter://settings` should open Settings. The app rejects unknown destinations and query parameters.

The initial local Windows x64 checks cover a locked install, dev startup, packaged sandbox settings, invalid requests, shared appearance and language, saved preferences, close-to-tray behavior and a second launch with a validated deep link. See [Actions](https://github.com/azadshaikh/electron-forge-shadcn-starter/actions/workflows/ci.yml) for per-commit native build results. Verify actual OS installation and upgrades separately.

## Test deep links

For `forgestarter://settings`, Windows uses the registered `forgestarter` scheme to launch the app. The app opens Settings on General. If an instance is already running, it receives the link and brings its window forward. The supported destinations are `overview`, `windows`, `native`, `appearance`, `settings`, `shortcuts` and `updates`. Use the [settings layout guide](settings.md) when extending navigation.

1. For a Windows standalone build, keep the entire extracted ZIP or the output of `npm run package` in a stable location. Quit the development instance first if it shares the same profile.
2. Open the standalone executable and choose **Native features → Deep link → Register**. This is a per-user Windows association. An installed MSIX declares its protocol in the package manifest. The development build can copy links but cannot register them.
3. Paste the link into **Win+R** to check Windows directly, or click a link in Chrome and accept the prompt to open the app. If you move the executable, register it again from its new location.

For a test without changing Windows settings, pass `forgestarter://settings` directly to the executable as a command-line argument. Substitute the current scheme from `app.config.json` after [rebranding](rebranding.md#deep-link-schemes).
