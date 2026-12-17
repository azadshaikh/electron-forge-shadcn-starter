import { globalShortcut } from 'electron';
import type { Settings } from '../shared/preferences';

export function registerGlobal(binding: string, activate: () => void) {
  try {
    return globalShortcut.register(binding, activate);
  } catch {
    return false;
  }
}

// Never release a working shortcut until both registration and persistence succeed.
export function saveShortcuts(
  previous: Settings,
  next: Settings,
  activate: () => void,
  save: () => boolean,
) {
  const oldKey = previous.shortcut && previous.bindings.global;
  const newKey = next.shortcut && next.bindings.global;
  if (newKey && newKey !== oldKey && !registerGlobal(newKey, activate)) return 'unavailable';
  if (!save()) {
    if (newKey && newKey !== oldKey) globalShortcut.unregister(newKey);
    return 'save-failed';
  }
  if (oldKey && oldKey !== newKey) globalShortcut.unregister(oldKey);
  return 'ok';
}
