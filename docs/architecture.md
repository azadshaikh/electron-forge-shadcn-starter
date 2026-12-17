# Architecture

## Main process

Own the application lifecycle, window registry, OS integration, settings persistence and update adapter. Acquire the single-instance lock before creating windows. Register platform events early and route queued launch requests after the app is ready. Prefer small modules with explicit dependencies and cleanup functions. Only introduce a dependency injection container when a concrete lifecycle needs it.

## Preload and IPC

Define a small API in `.eipc` schemas. Generate the main, preload and renderer interfaces using [MarshallOfSound IPC](https://github.com/MarshallOfSound/ipc). Bundle preload code with Forge. A new browser frame must establish trust before commands run. Share typed snapshots and updates so a newly opened window sees current state. Main owns persistence. React owns transient UI state.

## Renderer

Use React, Tailwind CSS, shadcn/ui and Lucide. Keep screens and shared controls in separate modules. Use local Poppins for the shell and settings and Geist for the showcase. A hash route must work with a packaged application and an offline machine. Centralize strings and avoid coupling native actions to React components. Keep the [shared settings layout](settings.md) independent of the replaceable demonstration screens.

## Target layout

| Location | Responsibility |
| --- | --- |
| `forge.config.mts` and `vite.*.config.mts` | Packaging, fuses, compilation, renderer aliases and CSS |
| `src/main` | Process lifecycle, windows and feature services |
| `src/preload.ts` | Isolated generated bridge |
| `schemas` | Typed public API and validators |
| `src/shared` | Identity, models and pure validation |
| `src/renderer` | App shell, routes, translations and shadcn components |
| `scripts` | Setup, diagnostics, build helpers and upstream comparison |
| `tests` | Unit, rendering and packaged desktop checks |
| `.github/workflows` | Unprivileged checks and protected release work |

## State and failure behavior

Validate persisted input with the same constraints as live changes. Recover invalid preferences to defaults and revalidate display bounds on startup. A notification, shortcut or update failure must leave the window functional. Avoid duplicate listeners across reloads. Protect secrets through a separate main-process adapter backed by the OS. Keep credentials out of preferences, frontend bundles and release artifacts.
