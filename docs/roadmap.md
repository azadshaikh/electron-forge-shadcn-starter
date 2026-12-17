# Delivery plan

Each milestone records implementation and verification separately. A merged workflow is only evidence that the workflow exists.

| Phase | Deliverable | Exit check |
| --- | --- | --- |
| 0 | Product specification, decisions, trust boundaries and platform plan | Documentation-only commit |
| 1 | Forge 8, Vite, React, TypeScript, Tailwind and shadcn/ui | Clean install, typecheck and first working window |
| 2 | Modules, IPC, shared preferences and trust checks | A second window receives changes. Malformed requests fail. |
| 3 | Custom window chrome, native menus, settings, translation and showcase | Keyboard and appearance checks in a packaged build |
| 4 | Tray, notifications, startup, shortcut, deep links and single instance | Real OS checks with unsupported cases documented |
| 5 | Native builds, update adapters, signing, notarization and publishing | Signed installation and upgrade on each supported target |
| 6 | CI, reusable setup, contributor guidance and upstream tracking | New product created from a clean clone. Stable release manually reviewed. |
| 7 | Downstream adoption | [Migrate an existing app](upstream.md#migrating-an-existing-app) in its own repository. Verify identity, settings and user data after upgrade. |

## Release readiness

**v1.0.0 source release review.** The starter and a [renamed sample product](rebranding.md#repeat-the-product-trial) passed [Desktop checks](https://github.com/azadshaikh/electron-forge-shadcn-starter/actions/workflows/ci.yml) on Windows x64, macOS arm64 and Ubuntu x64. Each run began with fresh hosted checkouts. All six jobs passed 76 tests, development reload, packaged UI, native builds, installer checks and checksum uploads.

| Starter check | Verified |
| --- | --- |
| Desktop lifecycle | Every host quit and relaunched the packaged app with the same isolated profile. A single window restored the saved theme and handled a second simulated suspend and resume. Menu tests checked Search in the active window with two windows open. |
| [Extended Windows profile](performance.md#two-hour-windows-run) | Over two hours the starter completed 2,000 visible window cycles, 80 tray restores and 80 simulated suspend and resume cycles. All 162 samples showed one remaining window and renderer. After the final idle minute, main private memory was 49.4 MiB, up 7.7 MiB from launch. JavaScript heap use returned to 5.6 MiB. |
| Windows | Enabled and removed a login item, exercised a second launch with a deep link and checked the MSIX name, scheme and logo files. A temporary certificate allowed installation, upgrade to the next package revision, downgrade rejection and removal. Only the manifest revision changed. |
| macOS | Mounted the DMG and verified the copied app’s identifier, icon, URL scheme, downgrade policy and ad hoc signature. Squirrel.Mac declined an older version from a loopback fixture, encountered a 503 download and checked again. |
| Linux | Displayed and activated a D-Bus notification. Installed, checked and removed DEB, RPM and Flatpak packages. Checked Flatpak permissions, name, URL scheme and launcher icon. For both brands, the exported 512 px PNG matched the generated artwork byte for byte and disappeared with the desktop entry after removal. |
| [Product trial](rebranding.md#repeat-the-product-trial) | Setup created Harbor Ledger. Renaming it to Harbor Notes changed the scheme, colors and artwork and kept the original profile and app ID. A separate Windows clone also verified dry runs, both distribution checksums, embedded files and production fuses. |
| Updates | [Adapter tests](../tests/updates.spec.ts) cover scheduling, overlap, retry, cancellation and [saving work before restart](releases.md#protecting-unsaved-work). The starter has no live update feed. |

## Before distribution

- **Starter maintainers** review the final tag, licenses, checksums and release notes. Repeat [Desktop checks](development.md#ui-tests-and-memory-profiling) if the candidate changes.
- **Product owners** supply production identifiers, trusted publisher certificates, macOS notarization and their own update service. Test signed upgrades between distinct builds, interrupted downloads, recovery, downgrade handling and relaunch on supported channels.
- **Desktop and hardware checks** cover real sign-in, physical sleep and wake, notification delivery, tray behavior, protocol registration and installed application launch. Windows and macOS notification clicks and the macOS login preference used test doubles. Check keyboard access, scaling, contrast and memory under the product’s actual workload.
- **Downstream adoption** remains a separate review in each product repository.

## Open decisions

Select production identities and certificate owners per product. Decide the update host, Linux distribution channels, supported architectures and minimum OS versions after testing. Keep credentials and identifiers specific to each product. Include the [MIT license](../LICENSE) and [third-party notices](../THIRD_PARTY_NOTICES.txt) in distributed builds.
