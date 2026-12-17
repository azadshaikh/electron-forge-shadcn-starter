# Contributor guide

- Read [the PRD](docs/prd.md), [architecture](docs/architecture.md) and [security model](docs/security.md) before extending the desktop shell. Keep product-specific behavior in downstream apps.
- Follow the [settings layout guide](docs/settings.md) for preferences and navigation. Use the shared page shell, grouped rows and translated search metadata.
- For branding work, follow [the rebranding guide](docs/rebranding.md). Use `npm run setup` only for a new product. Preview existing product changes with `npm run rebrand -- ... --dry-run`, preserve the update and profile identity, and verify with `npm run branding:check`.
- Run commands from the repository root. Use npm and the committed lockfile. Keep Forge packages on the same release. Check [the reference decisions](docs/decisions.md) before adding a build tool or IPC library.
- Edit `schemas/desktop.eipc` and run `npm run ipc`. Generated code in `src/ipc` and icons in `assets/generated` stay out of version control.
- Validate input in main, keep the preload small, and preserve the sandbox, isolation, CSP and production fuses. Never add secrets to the renderer, screenshots or fixtures.
- Run `npm run check` and the relevant desktop checks from [the development guide](docs/development.md). Use isolated profiles. Keep login changes, system registrations and notifications behind an explicit action.
- Report host and packaging gaps honestly. Signing, publication and update feeds are separate release operations. Never publish as a side effect of testing.
