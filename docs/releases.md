# Distribution and updates

## Starter source releases

The starter ships as source. Choose a reviewed commit, match the version in `package.json` and `package-lock.json` to the proposed tag, and run **Desktop checks** for both the starter and a renamed product. Verify the archive contains the license, third-party notices, lockfile and build scripts. Test `npm ci` and `npm run check` from an extracted copy before publishing the draft.

Record the source commit when you [set up a product](rebranding.md#create-a-new-product). Each app owns its signing credentials, native installers and update service. The **Prepare signed draft** workflow is for teams distributing their own app.

## Product packages

Use [Forge v8](https://forge.electronjs.org/cli/) to start, package, make and release. Build separately on native runners. Developers can make a test package without access to signing credentials.

| Target | Deliverables | Update route | Evidence required |
| --- | --- | --- | --- |
| Windows | MSIX and portable ZIP | Electron MSIX updater with a controlled HTTPS feed. Portable ZIP users replace the build manually. | Windows SDK, valid manifest identity, trusted signing, clean installation and upgrade |
| macOS | DMG and ZIP | Native macOS updater consuming a signed archive | Developer ID signature, hardened runtime, notarization, Gatekeeper validation and upgrade |
| Linux | DEB, RPM and Flatpak | System package repositories or a Flatpak remote | Clean install, launcher, tray, permissions, update and removal on supported desktops |

The [MSIX maker](https://forge.electronjs.org/config/makers/msix/) is experimental and requires Windows with the SDK installed. Validate each major maker change. No NSIS or Squirrel.Windows dependencies belong in this project. Signing a Windows installer requires a publisher identity that matches the signing certificate. A locally created unsigned artifact is a packaging check.

## Testing installers

Manually run **Actions → Desktop checks** on a reviewed branch with the memory option off. The [installation checks](../.github/actions/verify-install/action.yml) use fresh hosted runners. Pull requests run the UI and build steps without these system changes.

- Windows checks the MSIX identity, display name, protocol and logo files. It signs two copies with a [temporary test certificate](https://learn.microsoft.com/en-us/windows/msix/package/create-certificate-package-signing). Only the manifest revision changes. The job verifies both signatures, installation, the app archive, upgrade and rejection of an older revision. It removes the package and test trust entry. A public release still needs a real publisher certificate and an upgrade between distinct builds.
- macOS verifies and mounts the DMG, checks the copied app's identifier, icon, protocol and downgrade setting, and signs and verifies a disposable copy ad hoc. This cannot establish Developer ID, Gatekeeper acceptance or notarization.
- Linux installs, inspects and removes the DEB on Ubuntu, the RPM inside Fedora and the Flatpak in the runner's user installation. The checks inspect executable permissions, desktop entries and the Flatpak sandbox. The Flatpak test checks the exported launcher name, scheme and icon ID, compares the exported PNG with the generated artwork, and verifies removal of both launcher and icon. A real desktop session is still needed for integration checks.

## Release sequence

1. Run lint, types, unit tests and packaged smoke checks on the selected revision. Keep signing identities out of these jobs.
2. Build release artifacts from a clean checkout. Use protected environments for Windows signing and macOS signing and notarization. Disable release publication if configuration or credentials are missing.
3. Save `out/make` and `out/make-results` for each platform. Preserve the original paths. Compute and verify SHA-256 checksums.
4. Restore all three sets into one release job. Use `electron-forge release --from-make` with the [GitHub publisher](https://forge.electronjs.org/config/publishers/github/). Check the draft, tag, changelog and downloads before promotion.
5. Promote a separate feed per platform, architecture and channel only after verifying the signed artifacts. A fork must use its own publisher and update host. Never distribute a maintainer token with the client.

## Update behavior

The [adapter](../src/main/updates.ts) reads the configured channel and waits for an explicit restart request. It disables MSIX downgrades with [`allowAnyVersion: false`](https://www.electronjs.org/docs/latest/api/auto-updater). macOS uses JSON feeds and sets [`ElectronSquirrelPreventDowngrades`](https://github.com/Squirrel/Squirrel.Mac/blob/main/Squirrel/SQRLUpdater.m) in the app bundle. Keep numeric release versions increasing and test the exact signed payload on each channel.

### Protecting unsaved work

Register editable documents in the main process with [`trackUnsavedWork`](../src/main/update-restart.ts). The stock example has no documents to register.

```ts
import { trackUnsavedWork } from './main/update-restart';

const stopTracking = trackUnsavedWork({
  isDirty: () => document.hasChanges(),
  save: async () => {
    await document.save();
  },
});
document.once('closed', stopTracking);
```

When the user selects **Restart now**, the app offers **Save and restart** or **Cancel** if needed. Resolve the save only after persistence succeeds. Keep the document dirty if it changes during the save. The app rechecks all registered documents before calling `quitAndInstall()`. Cancellation, a rejected save or new changes keep the app open. Implement normal window-close and shutdown handling separately.

### Product requirements

Use [Electron autoUpdater](https://www.electronjs.org/docs/latest/api/auto-updater) on supported installations. Keep manual checks available and background checks configurable. Show the offered version and release notes where available. Use an indeterminate indicator if the backend lacks byte progress. Verify restart deferral and the active document integration. Reject downgrades. Keep stable and beta releases separate. Do not claim native Linux self-updates or assume a GitHub release automatically supplies an MSIX feed.

Before a public release, exercise offline startup, failed signature, interrupted download, stale feed, retry, deferred installation and a real upgrade from the previous signed package. A rollback should ship the corrected code under a higher version.

## Build prerequisites

Use `npm run make` on each target OS. The Windows maker discovers the newest installed SDK containing MakeAppx, MakePri and SignTool. Set `WINDOWS_KIT_PATH` to an architecture-specific SDK binary directory to override discovery. Local builds use a development publisher. For a portable check, extract the entire ZIP before launching the executable. Installing the unsigned MSIX is outside the local smoke test.

Use macOS for DMG and ZIP. The Flatpak uses the Zypak wrapper from [Electron BaseApp 26.08](https://github.com/flathub/org.electronjs.Electron2.BaseApp/blob/branch/26.08/org.electronjs.Electron2.BaseApp.yml) and omits blanket home directory and network access. Review the finish arguments before adding a feature that needs either permission. See [the build-host action](../.github/actions/setup/action.yml) for the Linux package list and Flatpak runtimes. CI retains checksums. The signed draft workflow retains the native packages and Forge manifests for the publish job.

## Release configuration

Configure protected GitHub environments named `signing` and `publishing` with required reviewers and tag restrictions. The [manual workflow](../.github/workflows/release.yml) accepts only a tag matching `v` plus the package version in the configured repository. Only its final job requests write access. Review the full tag contents and its desktop checks before approving either environment.

| Environment | Secrets | Variables |
| --- | --- | --- |
| signing, Windows | `WINDOWS_CERTIFICATE_BASE64`, `WINDOWS_CERTIFICATE_PASSWORD` | `WINDOWS_PUBLISHER` matching the certificate subject |
| signing, macOS | `APPLE_CERTIFICATE_BASE64`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_ID`, `APPLE_APP_PASSWORD` | `APPLE_SIGNING_IDENTITY`, `APPLE_TEAM_ID` |
| publishing | The workflow uses the short-lived GitHub Actions token | Repository from `app.config.json` |

Configure `updateBase` in `app.config.json` only after establishing a trusted HTTPS update service. The client appends the channel and platform, for example `/stable/win32-x64.json` or `/beta/darwin-arm64.json`. Serve the appropriate native updater metadata and signed payloads. Opt-in automatic checks run on launch and every four hours. The default host is empty. The release workflow prepares a draft and leaves feed promotion to the product owner.

The Windows manifest maps the three numeric version segments to `major.minor.patch.0`. Give successive Windows builds distinct, increasing numeric versions, including beta builds. A prerelease suffix alone does not change the MSIX version. Validate signing, feed metadata, upgrade behavior and recovery with a real installed product before enabling this service.
