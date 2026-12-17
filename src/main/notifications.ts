import { app, Notification, shell } from 'electron';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { windowsProductName } from '../shared/windows';

// On Windows isSupported() starts registration on a worker thread. A first
// toast can reach Windows before the sender shortcut has been created.
async function waitForSender(id: string) {
  const name = windowsProductName(app.getName(), app.isPackaged);
  const link = join(
    app.getPath('appData'),
    'Microsoft',
    'Windows',
    'Start Menu',
    'Programs',
    name + '.lnk',
  );
  // A redirected Start Menu may live elsewhere. Let Windows handle it after
  // a bounded wait instead of creating a second shortcut.
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      if (shell.readShortcutLink(link).appUserModelId === id) return;
    } catch {
      // Electron is still creating the shortcut.
    }
    await delay(100);
  }
}

let registration: Promise<void> | undefined;

// Checking support in a Windows state snapshot would register shortcuts even
// for an automated launch that never requests a notification.
export function notificationAvailable(windows: boolean) {
  return windows || Notification.isSupported();
}

export async function prepareNotification(windowsId: string | undefined) {
  if (!Notification.isSupported()) return false;
  if (windowsId) await (registration ??= waitForSender(windowsId));
  return true;
}
