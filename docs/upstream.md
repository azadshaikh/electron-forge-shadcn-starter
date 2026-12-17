# Reusing and maintaining the starter

Create a derived repository from a verified commit of [electron-forge-shadcn-starter](https://github.com/azadshaikh/electron-forge-shadcn-starter). Keep original license notices, capture the complete commit SHA and make a separate commit for product identity and feature changes.

## Ownership

- **Starter** owns the desktop lifecycle, shared desktop services, IPC tooling, foundational UI, tests and packaging examples.
- **Product** owns brand assets, app ID, protocol, data migration, supported channels, feature screens, release permissions and secrets.
- **Shared review** covers dependency upgrades, migrations, new native permissions and security changes.

## Review process

Add the starter as a fetch-only remote and compare its main branch with the last reviewed revision. Refuse a divergent history. Inspect each pending commit in order. Record adopted, adapted, already present, deferred or not applicable, with reasons and verification. Deferred changes need a follow-up. Advance the revision only through reviewed work. Never automatically overwrite a downstream checkout or copy its credentials into this repository.

## Migrating an existing app

Record the previous upstream and revision before changing the desktop project. In a monorepo, map the starter to the desktop workspace and adapt root CI, ignore files and shared packages individually. Preserve server discovery, API contracts, window behavior, app identity and user data. Verify an unpacked build and a migration from the previous installed version before switching upstreams.

## Product initialization

Run `npm ci` in the new checkout. For an interactive setup, run `npm run setup`. To supply every product field, use a command like this and add `--source` with the full 40-character starter commit when known.

```sh
npm run setup -- --name "North Studio" --id dev.example.northstudio --scheme northstudio --repo example/north --author "Example"
```

The setup script validates the new identity and generates all icon formats before writing changes. Include `--logo` with a square SVG and choose `--primary` and `--secondary` hex colors, or supply them later with `npm run rebrand`. See the [rebranding guide](rebranding.md) for previews and verification. Set `starterRevision` to the actual source SHA if omitted. Git remotes, signing credentials and workflows stay unchanged. Setup clears the inherited update host.

## Review a newer version

```sh
npm run upstream -- --fetch
npm run upstream -- --json
```

The first command fetches the starter's main branch into `refs/remotes/forge-starter/main`. The next command reads the cached comparison and includes affected paths. Use `--from` followed by a full SHA to compare against a different reviewed baseline. The command refuses an unknown or divergent baseline and never merges changes. Record one row per decision in the downstream review ledger.

| Source commit | Decision | Product change or follow-up | Verification |
| --- | --- | --- | --- |
| Full SHA | Adopted, adapted, already present, deferred or not applicable | Link to the product commit or issue | Tests and host evidence |
