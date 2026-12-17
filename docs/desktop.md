# Desktop behavior

## Windows and application menus

Use a draggable title area with non-draggable controls. Keep native macOS traffic lights and menu roles. Place the app icon first in the title bar, leaving room for the macOS window controls. The icon is part of the draggable area. The sidebar toggle sits next to it and accepts clicks, taps and keyboard activation. Show the app icon and name together below Settings in the primary sidebar. Resizing or hiding the sidebar keeps the toggle and menus in place. On Windows and Linux, File, Edit, View and Help open their native menus beneath each button. Choose **View → Search…** to open the palette in the active window. Search is the first command and shows the current keyboard shortcut. Window commands also live under View. Use the arrow keys to move between the menu buttons and Enter, Space or Down to open a menu. On macOS use the system menu bar. Restore a visible window when a user reopens the application. A new window has its own navigation and shares preferences with other windows.

## Lifecycle and OS integrations

| Event | Expected result |
| --- | --- |
| Second launch | Focus and restore the existing application. Forward only validated route information. |
| Close | Respect the background preference. Hide only if there is a way back through a tray icon. |
| Explicit quit or OS shutdown | Release shortcuts, dispose of the tray and allow windows to close. |
| Notification click | Show a live window or create a new one. Avoid sensitive content in previews. |
| Login launch | Respect opt-in. Avoid registration during local development. Report OS restrictions accurately. |
| Deep link | Accept the configured scheme and known routes only. Reject passwords, paths, extra parameters and unknown hosts. |
| Suspend and resume | Save settings and normal bounds on suspend. Refresh each trusted window with the latest OS state on resume. |
| Update restart | Ask to save changes when a product has registered [unsaved work](releases.md#protecting-unsaved-work). Leave the app open if saving fails or the user cancels. |
| Display removed | Clamp saved bounds to a visible work area or use the default position. |
| Shortcut conflict | Keep the UI accessible. Explain that the shortcut is unavailable. |
| Offline or unsupported updater | Preserve the active version, allow retry and show a platform-specific message. |

## Showcase and configuration

The showcase should use real actions and reflect host capabilities. Use a text sample for clipboard demonstrations and show only the selected file name for a file picker. Keep privacy-sensitive dialogs behind user actions. Application name, identifier, deep-link scheme, repository, visual assets and feature flags belong to the derived product. Use a unique scheme and app ID for each installation family.
