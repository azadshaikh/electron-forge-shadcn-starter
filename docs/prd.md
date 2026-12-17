# Product requirements

**Electron Forge Shadcn Starter** · Initial scope · December 16, 2026

## Purpose

A developer building a desktop product should be able to start from a working window, safe desktop operations and a repeatable packaging workflow. A small team should be able to launch several products and review starter improvements in each downstream repository. Product teams own their domain features, provider credentials and customer data.

## First successful session

1. A developer installs locked dependencies, starts the app and sees a working desktop showcase.
2. They open a second window, change the theme and see both windows update. Reopening the app restores the choice.
3. They try an OS integration, check what their platform supports and return to the app from the tray.
4. They set a product identity, replace the showcase and generate a local package without a signing account.
5. A maintainer builds the same revision on three platforms. A release manager can inspect artifacts, sign where applicable and promote a verified draft.

## Requirements and acceptance criteria

| ID | User outcome | Acceptance check |
| --- | --- | --- |
| DS-01 | Start another product | One setup command accepts a name, app ID, scheme and repository. Invalid values leave files intact. The guide covers icons, optional modules and replacing samples. |
| DS-02 | Use familiar controls | The custom title bar supports dragging and native window actions. Application menus support keyboard shortcuts. Closing the last window follows platform conventions and preferences. |
| DS-03 | Work with multiple windows | An additional window has independent window controls. Preference changes reach every open window, survive restart and respect the system theme. Off-screen bounds recover after a display change. |
| DS-04 | Extend IPC safely | Generated contracts cover commands and change events. Invalid requests, child frames and untrusted origins cannot perform privileged operations. Renderers never receive Node primitives. |
| DS-05 | Remain available | Tray actions show and quit. Background mode hides on close when a tray exists. Quit always terminates. Startup is opt-in and reports unsupported hosts. |
| DS-06 | Bring the user back | A second launch activates the running app. Deep links specify known destinations. Malformed links have no effect. Native notifications can return focus to the app. |
| DS-07 | Use OS tools | Demonstrate a global shortcut, a constrained clipboard action and a native file dialog. Explicit user actions trigger OS effects. Permission failures are recoverable. |
| DS-08 | Personalize the app | Light, dark and system appearance, developer-defined brand colors, configurable shortcuts with conflict detection and reset, keyboard navigation, accessible labels, translation resources and local fonts are available. The interface works offline. |
| DS-09 | Inspect and recover | Users can see platform, application version and update availability. Handle UI failures with a recovery action. Exclude secrets and private payloads from logs. |
| DS-10 | Distribute across platforms | Produce Windows MSIX and ZIP, macOS DMG and ZIP, and Linux DEB, RPM and Flatpak via Forge. Exclude NSIS and Squirrel.Windows. |
| DS-11 | Stay current | Support manual and automatic update checks, version information, release notes, progress where available, deferral and stable or beta feeds. Unsupported packages explain the appropriate upgrade path. |
| DS-12 | Publish a trusted release | Build on each native host, produce checksums, isolate signing material, sign Windows, sign and notarize macOS and collect tested files in a draft GitHub release. |
| DS-13 | Keep improving derived products | Pin the source revision and record review decisions for new changes. Product code, branding and signing identities survive starter updates. |
| DS-14 | Maintain quality | Type checking, linting, unit and packaged-app checks run in CI. Contributor instructions explain how to add a feature and test the trust boundary. |

## Release gates

A successful development launch does not prove installation, OS registration or automatic updates. Exercise installed builds on each advertised host. Check keyboard operation, text scaling, theme contrast, sleep and restore, offline startup and clean uninstall. Verify an upgrade from a previous signed build before promoting an update channel. Document actual evidence separately from this specification.

## Boundaries

OAuth providers, databases, cloud telemetry, subscriptions and product-specific workflows are optional extensions. The template must start without any hosted service or secret. Never publish an installation, sign a release or modify a downstream application as a side effect of creating the starter.
