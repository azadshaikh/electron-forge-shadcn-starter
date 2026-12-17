import { beforeEach, expect, it, vi } from 'vitest';
import { change, defaults, readPreferences } from '../src/shared/preferences';
import { acceleratorFor, bindingIssue, defaultBindings, isShortcut } from '../src/shared/shortcuts';
import { saveShortcuts } from '../src/main/shortcuts';

const globalShortcut = vi.hoisted(() => ({ register: vi.fn(), unregister: vi.fn() }));
vi.mock('electron', () => ({ globalShortcut }));
beforeEach(() => {
  globalShortcut.register.mockReset().mockReturnValue(true);
  globalShortcut.unregister.mockReset();
});

it('normalizes physical keys and modifiers consistently on either platform', () => {
  const key = { code: 'KeyP', metaKey: false, ctrlKey: true, shiftKey: true, altKey: false };
  expect(acceleratorFor(key, false)).toBe('CommandOrControl+Shift+P');
  expect(acceleratorFor(key, true)).toBeUndefined();
  const mac = { ...key, ctrlKey: false, metaKey: true };
  expect(acceleratorFor(mac, true)).toBe('CommandOrControl+Shift+P');
  expect(acceleratorFor({ ...mac, metaKey: false, altKey: true, code: 'Digit4' }, true)).toBe(
    'Alt+Shift+4',
  );
  expect(acceleratorFor({ ...key, code: 'Comma', shiftKey: false }, false)).toBe(
    defaultBindings.settings,
  );
  expect(acceleratorFor({ ...key, code: 'Space' }, false)).toBe(defaultBindings.global);
  expect(acceleratorFor({ ...key, ctrlKey: false }, false)).toBeUndefined();
  expect(acceleratorFor({ ...key, code: 'ShiftLeft' }, false)).toBeUndefined();
});

it.each([
  'K',
  'Shift+K',
  'Ctrl+K',
  'CommandOrControl+Shift+Shift+N',
  'Alt+F13',
  'Alt+Tab',
  'Alt+Fn',
  'Alt+K+L',
  'Alt+K\n',
])('refuses unsupported accelerators including %s', (value) => {
  expect(bindingIssue(defaultBindings, 'sidebar', value)).toBe('invalid');
});
it.each(['CommandOrControl+C', 'Alt+F4', 'CommandOrControl+W', 'CommandOrControl+Shift+I'])(
  'reserves %s',
  (value) => {
    expect(bindingIssue(defaultBindings, 'sidebar', value)).toBe('reserved');
  },
);

it('validates complete maps on load and rejects untrusted or conflicting edits', () => {
  expect(isShortcut('__proto__')).toBe(false);
  expect(change(defaults, 'bindings', defaultBindings)).toBeUndefined();
  expect(bindingIssue(defaultBindings, 'sidebar', defaultBindings.newWindow)).toBe('newWindow');
  expect(bindingIssue(defaultBindings, 'sidebar', defaultBindings.global)).toBe('global');
  expect(bindingIssue(defaultBindings, 'sidebar', defaultBindings.sidebar)).toBeUndefined();
  const swapped = {
    ...defaultBindings,
    search: defaultBindings.settings,
    settings: defaultBindings.search,
  };
  expect(readPreferences({ bindings: swapped }).bindings).toEqual(swapped);
  for (const search of [false, 'Alt+F4', 'X', defaultBindings.settings]) {
    expect(readPreferences({ theme: 'light', bindings: { search } })).toEqual({
      ...defaults,
      theme: 'light',
    });
  }
});

const enabled = { ...defaults, shortcut: true };
const updated = { ...enabled, bindings: { ...defaultBindings, global: 'Alt+Shift+G' } };
it('keeps a disabled shortcut local and registers only on opt-in', () => {
  const save = vi.fn(() => true);
  expect(saveShortcuts(defaults, { ...updated, shortcut: false }, vi.fn(), save)).toBe('ok');
  expect(globalShortcut.register).not.toHaveBeenCalled();
  expect(saveShortcuts(defaults, enabled, vi.fn(), save)).toBe('ok');
  expect(globalShortcut.register).toHaveBeenCalledOnce();
  expect(saveShortcuts(enabled, defaults, vi.fn(), save)).toBe('ok');
  expect(globalShortcut.unregister).toHaveBeenCalledWith(defaultBindings.global);
});

it('preserves the old binding when the OS refuses a change or persistence fails', () => {
  const save = vi.fn(() => false);
  globalShortcut.register.mockReturnValueOnce(false).mockImplementationOnce(() => {
    throw new Error('busy');
  });
  for (let i = 0; i < 2; i++) {
    expect(saveShortcuts(enabled, updated, vi.fn(), save)).toBe('unavailable');
  }
  expect(save).not.toHaveBeenCalled();
  expect(globalShortcut.unregister).not.toHaveBeenCalled();
  expect(saveShortcuts(enabled, updated, vi.fn(), save)).toBe('save-failed');
  expect(globalShortcut.unregister).toHaveBeenCalledExactlyOnceWith(updated.bindings.global);
  expect(saveShortcuts(enabled, updated, vi.fn(), () => true)).toBe('ok');
  expect(globalShortcut.unregister).toHaveBeenLastCalledWith(defaultBindings.global);
  expect(saveShortcuts(updated, enabled, vi.fn(), () => true)).toBe('ok');
  expect(globalShortcut.unregister).toHaveBeenLastCalledWith(updated.bindings.global);
});
