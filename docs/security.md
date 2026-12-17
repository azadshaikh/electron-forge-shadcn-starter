# Security model

The renderer is an untrusted caller. Installed web assets are bundled locally. A development server is permitted only in development. The main process enforces every rule independently of visible controls.

- Keep sandboxing and context isolation on. Keep Node integration off. Allow a renderer reload only when it targets the exact current URL of a trusted window. Vite can request this while loading modules. Block navigation to different URLs, popups, webviews and permission requests. Use a restrictive content security policy and local fonts.
- Validate the sender frame and exact origin. Restrict handlers to windows created by this process. Validate values and bounds before using them. Never export raw ipcRenderer, a command runner, general filesystem access or arbitrary URL opening.
- Separate public settings from secrets. Store only non-sensitive preferences as JSON. For future credentials, require OS-backed protection and fail closed if unavailable. On Linux detect plaintext fallback. Avoid logging tokens, clipboard content, paths and link queries.
- Require explicit intent for opening a file dialog, registering at login or showing a notification. A protocol activation may navigate to a known screen. It may never authorize a privileged action.
- Enable DevTools and the View menu toggle only when the unpackaged app uses the Vite development server. Disable DevTools in every window that loads built assets.
- Use ASAR and harden production fuses. Keep debugger allowances limited to isolated testing. Ensure release jobs never sign test builds.
- Protect signing identities, passwords, update endpoints and GitHub permissions. Never expose publishing credentials to pull requests. Code signing and checksums serve different purposes.
- Review every new privileged method with malformed input, an untrusted frame, a closed window and an unavailable OS service.

Follow [Electron's security checklist](https://www.electronjs.org/docs/latest/tutorial/security). Report vulnerabilities privately through the repository maintainers. Include a redacted reproduction, affected versions and host details.
