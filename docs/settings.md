# Desktop settings

Open Settings from the bottom of the primary sidebar or use the default **Ctrl+,** shortcut. On macOS use **Command** in place of **Ctrl**. **View → Search…** opens the app-wide palette for pages, settings and actions. The menu follows the configured shortcut, which defaults to **Ctrl+K**. The button next to the app icon in the title bar shows or hides the primary sidebar on every page. Its default shortcut is **Ctrl+B**. Drag the centered grip or any part of the divider to resize the sidebar. You can also focus the divider and use the arrow keys. The width is saved in the local profile and constrained to 200–360 pixels with at least 60% of the window reserved for content.

In the [Search palette](images/search.png), type to filter results. Use **↑** and **↓** to move between matches and **Enter** to select the highlighted result. Press **Esc** or click the Esc key in the field to dismiss Search and return to the previous control. The navigation hint appears with multiple matches. The selection hint appears when there is at least one match.

All four pages appear directly under the Settings heading. To find a control from anywhere in the app, open **View → Search…** and type its name. Searching for `language` opens General when you press **Enter**. The palette matches translated page names and control keywords. Every word must match.

| Page | Route | Contents |
| --- | --- | --- |
| General | `#settings` | Theme, display language, launch at sign-in and close to tray |
| Appearance | `#appearance` | Theme buttons and a live preview with the [brand colors](rebranding.md#primary-and-secondary-colors) |
| Shortcuts | `#shortcuts` | Change or reset navigation shortcuts and the optional global shortcut |
| Updates | `#updates` | Current version, release notes when available, update channel and automatic checks |

The theme controls operate on one shared preference. System Default follows Spanish on Spanish-language desktops and uses English for other locales. Explicit language choices take priority. The pinned Settings footer includes a GitHub button that opens the configured product repository. The version and arrow icon form one keyboard-accessible link to Updates. Use the buttons on that page to check for updates or restart. Builds without a feed show manual update instructions.

## Shortcuts

Select a key combination, hold **Ctrl** (macOS **Command**) or **Alt** (macOS **Option**), and press a letter, digit, function key, Space or supported punctuation. **Shift** is optional. Release the keys to save. Escape, Tab or leaving the control cancels recording.

| Action | Default on Windows and Linux |
| --- | --- |
| Search | Ctrl+K |
| Settings | Ctrl+, |
| Toggle sidebar | Ctrl+B |
| Overview | Ctrl+1 |
| New window | Ctrl+N |
| Show app from anywhere | Ctrl+Shift+Space, disabled until enabled |

A [duplicate shortcut](images/shortcuts.png) identifies the other action and leaves the previous assignment in place. Common editing and window commands are reserved. Use **Reset** to restore one action. If another action already uses its default, reassign that action or use **Reset all**. Resetting restores the keys and preserves the global enable switch.

The app checks system availability when you enable the global shortcut or change it while enabled. A failed registration preserves a working shortcut. If the OS refuses the saved shortcut on startup, the switch turns off with an explanation. Pick another combination and enable it again.

Keep [default bindings and validation](../src/shared/shortcuts.ts) in sync with the IPC schema when adding actions. Use the saved bindings for menus, accessible key hints and keyboard handling. Register system-wide shortcuts only after opt-in.

## Adding a page

1. Add its stable key to `settingsScreens` in [preferences.ts](../src/shared/preferences.ts). This also permits the key as a deep-link destination. Keep privileged actions behind a separate, explicit user interaction.
2. Add the icon, translated label, description and search terms to [navigation.ts](../src/renderer/navigation.ts). Index control names in both languages. Keep user data, paths and control values out of search.
3. Register its body in [settings-pages.tsx](../src/renderer/settings-pages.tsx). [SettingsView](../src/renderer/settings.tsx) owns the heading, navigation, scroll area and pinned footer. The [Search palette](../src/renderer/components/search-palette.tsx) uses the same page metadata.
4. Use [SettingsGroup, SettingsRow and SelectSetting](../src/renderer/components/settings-layout.tsx) with [Option or Choice](../src/renderer/components/controls.tsx). Group related controls under a short legend. Each row describes one setting and its effect. Associate form labels and hints by ID. Explain why a disabled control is unavailable.
5. For a persisted preference, update the validated defaults and choices, the [IPC schema](../schemas/desktop.eipc) and the main-process handler. Run `npm run ipc`. Use the shared snapshot and `change` helper so other windows update immediately.
6. Extend the navigation and packaged tests. Check both languages, light and dark themes, keyboard navigation and the minimum window size. Exercise unavailable actions without changing host settings.

## Layout rules

Pin the product icon and name beneath Settings in the primary sidebar. Align this row with the Settings sidebar footer. The app icon stays in the title bar when the sidebar is hidden. Long names truncate and show the full name on hover. Use the shared [Kbd and KbdGroup](../src/renderer/components/ui/kbd.tsx) components for raised keycaps, with one keycap per key. Use the saved binding for the accessible shortcut.

The Settings sidebar is 224px wide on large windows. Place the page links directly under the heading. Let them scroll independently above the pinned footer. Keep GitHub and the version link on one row. Below 441px of available settings space, navigation moves above the page and the footer stays at the bottom. Page content is centered at a maximum width of 896px with 32px spacing on wide layouts. Each group shares a single bordered surface with row dividers. Selects use a 224px column and stack under their labels on narrow cards. Compact switches stay beside their labels. Keep these dimensions in [styles.css](../src/renderer/styles.css) so pages stay consistent.
