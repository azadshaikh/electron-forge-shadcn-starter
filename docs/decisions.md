# Reference review and dependency decisions

Reviewed December 16, 2026. These projects inform independent implementations. Preserve upstream license notices for any material reused.

| Reference | Adopt | Choice for this starter |
| --- | --- | --- |
| [Electron Forge 8](https://forge.electronjs.org/) | Vite template, makers, fuses, publishers and release manifests | One build lifecycle from development through release. Use the [v8 CLI flag](https://github.com/electron/forge/blob/v8.1.1/packages/external/create-electron-app/src/init-scripts/find-template.ts) for TypeScript. |
| [Guasam Electron React App](https://github.com/guasam/electron-react-app) | Themed desktop chrome, window menus, main-owned cross-window state and error recovery | Build the shell over the selected IPC contract. Omit Electron Builder and a second IPC library. |
| [Electron Modular Boilerplate](https://github.com/trae-op/electron-modular-boilerplate) | Feature organization, lifecycle management, testing, update UI and agent guidance | Keep authentication optional. Avoid binding the starter to any OAuth provider or updater backend. |
| [MarshallOfSound IPC](https://github.com/MarshallOfSound/ipc) | Schema compilation, validation, generated bridge, typed events and stores | Gate origin and frame access. Check generated wiring in a sandboxed packaged window. |
| [electron-vite](https://electron-vite.org/) | Separate build targets, quick feedback and predictable aliases | Use the [Forge Vite plugin](https://forge.electronjs.org/config/plugins/vite/) to own those builds. |
| [LuanRoger electron-shadcn](https://github.com/LuanRoger/electron-shadcn) | Local Geist typography, translated UI, routing, Forge fuses, draft publishing, Vitest and Playwright | Keep a single IPC layer. Introduce routing or query libraries only where they simplify real screens. Exclude its Squirrel maker. |
| [shadcn/ui](https://ui.shadcn.com/) | Editable component source, semantic tokens and accessible primitives | Keep the registry configuration in the repository. Review diffs before refreshing installed components. |

## Dependency policy

Resolve latest stable versions at setup, commit a reproducible lockfile and check peer ranges. Upgrade related Forge packages together. Test the compiler, preload, native dependencies and packaged build before promoting major upgrades. Record any compatibility pins and the conditions for removing them.

The design baseline is Forge 8.1.1, Electron 45, Vite 8, React 19, Tailwind 4 and TypeScript 7 where supported. Forge's own Vite template still selects TypeScript 6. The manifest and lockfile are authoritative for the installed versions. Keep prerelease dependencies opt-in. Review security fixes independently from feature upgrades.

## First locked install

The first implementation uses npm 11 with a lockfile. Node type declarations follow the Node 24 runtime embedded in Electron 45. The other direct dependencies resolved to their current stable versions when the lockfile was created. The `@electron/rebuild` override selects `node-gyp` 13.2.0 so that it uses the supported tar 8 extraction API. Remove it when the upstream range includes this version. Pinning tar 8 under `node-gyp` 12 breaks streaming extraction. Recheck native module builds when adding a native dependency.

## Packaging dependency maintenance

The first audit reported 13 affected packages through two vulnerable transitive dependencies. The current lockfile removes both vulnerable versions. Keep the official Forge makers and run a full `npm audit` after dependency changes.

| Consumer | Compatibility change | Removal condition |
| --- | --- | --- |
| `appdmg` 0.6.6 | Replace [image-size 0.7.4](https://github.com/advisories/GHSA-w3rx-r6r6-pgpr) with 2.3.0. A [small adapter](../build/compat/image-dimensions/index.cjs) converts the file API's promise to the callback used for DMG backgrounds. | The installer adopts the supported image-size file API. |
| `electron-installer-common` 0.10.4 | Use [Node's file globbing API](https://nodejs.org/api/fs.html#fsglobpattern-options-callback) for the two callback calls that relied on [glob 7.2.3](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g). Reuse [ASAR 4](https://github.com/electron/asar/releases/tag/v4.0.0) at 4.3.4 for metadata extraction, which also removes the nested glob 7 dependency. | The installer updates its file matching and archive dependencies. |

The two npm `file:` overrides resolve from their consumers under `node_modules` to the checked-in `build/compat` directory. Include that directory when copying the starter. Tests exercise the adapters and check how the native installer resolves each one on its own build host. Keep the lockfile, adapters and package manifest together when carrying this change downstream.
