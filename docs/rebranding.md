# Rebrand the desktop app

Use **setup** once in a new product checkout. Use **rebrand** for later visual changes. Both update the native assets, HTML title and app metadata together. Run the commands from the desktop project root with Node 24.15+ and npm 11. Run `npm ci` in a fresh checkout. Stop the development process before applying changes, then start it again to reload the main process.

## Change an existing brand

Prepare a square, self-contained SVG. In the examples the file is `./north.svg`. Replace that path with your artwork. Preview the changed files first.

```sh
npm run rebrand -- --name "North Studio" --description "North Studio desktop" --logo ./north.svg --accent ocean --dry-run
```

Apply the same command without `--dry-run`. Supply only the options you want to change. For example, to replace just the artwork, use `npm run rebrand -- --logo ./north.svg`.

```sh
npm run rebrand -- --name "North Studio" --description "North Studio desktop" --logo ./north.svg --accent ocean
npm run branding:check
npm start
```

The name accepts 2–48 letters, digits, spaces and hyphens, starting and ending with a letter or digit. Keep the logo legible in light and dark themes and at 16 pixels.

Changing the displayed name preserves the npm package name, version, application ID, repository, update host and starter revision. The first rename records the previous product name in `profileName` so ordinary launches keep the same settings directory. An explicit `--user-data-dir` takes priority. A custom package description stays unchanged unless supplied. Check installed upgrades, login entries, shortcuts, protocol handlers and macOS bundle names before shipping a rename.

## Primary and secondary colors

Set the two shadcn colors in [app.config.json](../app.config.json) or use these flags with either `setup` or `rebrand`. Quote six-digit hex values so the shell keeps the leading `#`. Each option works independently.

```sh
npm run rebrand -- --primary "#c8430b" --secondary "#f1f2f4" --dry-run
npm run rebrand -- --primary "#c8430b" --secondary "#f1f2f4"
npm run branding:check
```

`primaryColor` controls primary buttons and switches. Focus rings, selection highlights and the illustration use related tones. `secondaryColor` controls secondary buttons such as **View source**. Each button gets black or white text automatically. Neutral backgrounds, borders and the SVG logo stay independent. Review the preview in both light and dark mode after rebuilding.

The older `--accent` option still sets the primary color from a preset (`ember`, `ocean`, `violet` or `forest`). Use it in place of `--primary`. For products with an older `defaultAccent` configuration, run `npm run rebrand -- --secondary "#f1f2f4" --dry-run` and repeat without `--dry-run` to convert the preset. Existing profiles keep their theme choice and ignore any old accent preference. Only developers can change the brand colors.

## Deep-link schemes

The scheme is the prefix before `://`. When it matches the current or original product name in lowercase without spaces or hyphens, `--name` updates it automatically. Renaming Forge Starter to North Studio changes `forgestarter://settings` to `northstudio://settings`. The destination stays the same. If an earlier rename left the original scheme behind, run `--name` again with the current display name.

Other custom schemes stay unchanged during a rename. Use `--scheme` to choose the prefix separately or override the suggestion. Supply just the prefix, with 3–36 lowercase letters, digits, dots or hyphens, starting with a letter. Use a unique scheme your product controls.

```sh
npm run rebrand -- --scheme north-client --dry-run
npm run rebrand -- --scheme north-client
```

Review the link preview before applying a change. Rebuild, [register the new scheme](development.md#test-deep-links) and update any published links. The tool leaves OS associations untouched. The application accepts only the configured scheme, so old links need a migration plan before you change a published prefix.

## Create a new product

Copy a verified starter revision into a new repository. Record its full Git SHA from the starter. Use your own name, reverse-DNS ID, URL scheme, author and GitHub repository.

```sh
npm run setup -- --name "North Studio" --id dev.example.northstudio --scheme northstudio --repo example/north --author "Example" --logo ./north.svg --accent ocean --dry-run
```

When you supply `--name`, you can omit `--scheme` to derive it from the name. Append `--source` and the full starter SHA if available. Review the preview, then repeat without `--dry-run`. Running `npm run setup` with no arguments prompts for all five values. Setup starts a new package at `0.1.0`, clears the inherited update feed and profile override, and records the supplied revision. The repository controls both in-app GitHub links and the draft publisher. Git remotes stay unchanged. Follow the [upstream guide](upstream.md) to record review decisions.

## Repeat the product trial

In **Actions → Desktop checks → Run workflow**, enable **Rebrand** and leave **Memory** off. The [test fixture](../.github/actions/verify-install/rebrand.mjs) runs only on fresh GitHub-hosted checkouts. It creates Harbor Ledger and then changes its name to Harbor Notes, replaces the artwork and sets both brand colors. Each command first previews its changes. The test checks that the preview leaves tracked files alone and that the rename preserves the package, app ID, original profile name, repository and starter revision. The derived link changes from `harborledger://settings` to `harbornotes://settings`.

Each host runs the regular UI, packaging and [installer checks](releases.md#testing-installers) against that product. The workflow retains checksums and discards the checkout. It never pushes the sample brand or publishes a release.

## Brand sources

| Source | What it controls |
| --- | --- |
| [assets/mark.svg](../assets/mark.svg) | Single master for the loading screen, title bar, sidebar footer, tray, notifications, Windows icons, macOS bundle and Linux packages |
| [package.json](../package.json) | Product name, package name, description, author and version. Keep the root lockfile metadata aligned. |
| [app.config.json](../app.config.json) | App ID, scheme, GitHub repository, primary and secondary colors, profile override, update host, feature switches and starter revision |
| [index.html](../index.html) | Initial window title, synchronized by the commands |
| [styles.css](../src/renderer/styles.css) | Neutral surfaces, semantic shadcn tokens and derived selection colors. CLI presets live in [accents.json](../src/shared/accents.json). |
| [overview.tsx](../src/renderer/overview.tsx), [screens.tsx](../src/renderer/screens.tsx) and [stack.tsx](../src/renderer/components/stack.tsx) | Example copy, translations and the React illustration. Replace these with your own onboarding or product screens. |

Keep paths and shapes inside the SVG, convert lettering to paths and avoid external resources. Use trusted artwork. The generator checks the dimensions and rejects an empty rendering. After manual edits, run `npm run icons`. Keep generated files in `assets/generated` out of Git. Preserve [LICENSE](../LICENSE), [third-party notices](../THIRD_PARTY_NOTICES.txt), the packaging adapters and the starter URL in `scripts/upstream.mjs`.

## Windows notification branding

Windows gets the small sender icon and name from the app's Start Menu entry. The notification's own icon and title control the larger image and message below it. On the first notification request, Electron registers a shortcut using the executable's product name and icon.

On Windows, `npm start` uses a private copy of Electron under `node_modules/.cache/forge-win32`. Forge embeds the product icon and adds ` (Dev)` to the sender name so development has its own shortcut. The sender ID ends in `.dev` and stays stable between launches. The taskbar still groups development windows by session. Changing the product name, artwork or Electron version selects a fresh runtime. An explicit `ELECTRON_OVERRIDE_DIST_PATH` keeps the supplied runtime's branding.

The standalone Windows build uses the product name and app ID without development suffixes. MSIX uses its package identity. To check the result, explicitly select **Send a notification** and compare both the header and message with the app. Check a new notification after a rebrand. Windows may retain older entries in Notification Center.

## Verify the result

1. Run `npm run branding:check` to check the metadata, HTML title and generated icon bytes. Run `npm run check` and `npm audit` for the rest of the project.
2. Run `npm run test:dev` and `npm run test:desktop` on a desktop host. Check the title bar icon and the logo and name below Settings in both windows. Verify the primary and secondary buttons in both new and existing profiles, including one with a saved accent.
3. On Windows, quit and start twice. Compare the taskbar icon and label with the title bar, primary sidebar and tray. Development uses a per-session group because Windows can reuse the Electron executable’s icon. Pin the installed app. If a previous pin still shows old artwork, unpin that shortcut and pin the current installed build.
4. Run `npm run make` to build distributables with production fuses. Inspect the actual packages. On Windows the standalone app loads an ICO whose filename changes with the artwork. MSIX uses manifest assets. On macOS check Finder and the Dock. On Linux check the launcher, tray and desktop entry.
5. Update the product README, screenshots, release settings and support links. See [releases](releases.md) before setting up signing or updates.

## Instructions for coding agents

- Establish whether the request is a new product or a change to an existing one. Inspect `git status`, the current identity, the supplied artwork and any downstream review ledger.
- Run the appropriate command with explicit flags and `--dry-run`. Check the planned paths and values against the request. Preserve unrelated edits. Never run a global search-and-replace over the starter’s name.
- Apply only the requested fields. Review `git diff`, including the logo, profile and release destination. Leave Git remotes, credentials, installed shortcuts and release publication alone.
- Run the verification steps available on the current host. Report the exact checks, tested hosts and any unverified installed behavior. Record downstream adaptations separately from the upstream source revision.
