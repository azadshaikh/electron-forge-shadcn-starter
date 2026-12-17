import { join } from 'node:path';
import { beforeEach, expect, it, vi } from 'vitest';
import { windowsProductName } from '../src/shared/windows';

const { isSupported, readShortcutLink } = vi.hoisted(() => ({
  isSupported: vi.fn(),
  readShortcutLink: vi.fn(),
}));
vi.mock('electron', () => ({
  app: { getName: () => 'North Studio', getPath: () => 'profile', isPackaged: false },
  Notification: { isSupported },
  shell: { readShortcutLink },
}));

beforeEach(() => {
  vi.resetModules();
  readShortcutLink.mockReset();
  isSupported.mockReset().mockReturnValue(true);
});

it('keeps the development sender separate from the installed product after rebranding', () => {
  expect(windowsProductName('North Studio', false)).toBe('North Studio (Dev)');
  expect(windowsProductName('North Studio', true)).toBe('North Studio');
});

it('defers Windows registration until the user asks and waits for the right shortcut', async () => {
  const { notificationAvailable, prepareNotification } = await import('../src/main/notifications');
  expect(notificationAvailable(true)).toBe(true);
  expect(isSupported).not.toHaveBeenCalled();
  const id = 'dev.example.north.dev';
  readShortcutLink
    .mockImplementationOnce(() => {
      throw new Error('Not created yet');
    })
    .mockReturnValueOnce({ appUserModelId: 'dev.example.north.dev.123' })
    .mockReturnValue({ appUserModelId: id });
  await expect(prepareNotification(id)).resolves.toBe(true);
  expect(readShortcutLink).toHaveBeenCalledWith(
    join('profile', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'North Studio (Dev).lnk'),
  );
  await expect(prepareNotification(id)).resolves.toBe(true);
  expect(readShortcutLink).toHaveBeenCalledTimes(3);
});

it('skips shortcut checks for OS-managed senders and unavailable notifications', async () => {
  const { notificationAvailable, prepareNotification } = await import('../src/main/notifications');
  await expect(prepareNotification(undefined)).resolves.toBe(true);
  isSupported.mockReturnValue(false);
  expect(notificationAvailable(false)).toBe(false);
  await expect(prepareNotification('dev.example.north')).resolves.toBe(false);
  expect(readShortcutLink).not.toHaveBeenCalled();
});
