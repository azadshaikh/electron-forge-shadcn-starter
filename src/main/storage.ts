import { app, screen, type BrowserWindow, type Rectangle } from 'electron';
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { readPreferences, type Settings } from '../shared/preferences';

export function storage() {
  const file = join(app.getPath('userData'), 'desktop.json');
  let data: { settings?: unknown; bounds?: Rectangle } = {};
  try {
    if (existsSync(file)) data = JSON.parse(readFileSync(file, 'utf8')) ?? {};
  } catch {
    console.warn('Could not load desktop settings. Using defaults.');
  }
  const bounds = data.bounds;
  const valid = bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isSafeInteger);
  const area = (valid ? screen.getDisplayMatching(bounds) : screen.getPrimaryDisplay()).workArea;
  const width = Math.min(area.width, Math.max(850, valid ? bounds.width : 1120));
  const height = Math.min(area.height, Math.max(610, valid ? bounds.height : 764));
  const start = valid
    ? {
        x: Math.max(area.x, Math.min(area.x + area.width - width, bounds.x)),
        y: Math.max(area.y, Math.min(area.y + area.height - height, bounds.y)),
        width,
        height,
      }
    : { width, height };
  return {
    start,
    settings: readPreferences(data.settings),
    save(settings: Settings, window?: BrowserWindow) {
      const next = {
        settings,
        bounds: window && !window.isDestroyed() ? window.getNormalBounds() : data.bounds,
      };
      try {
        writeFileSync(file + '.tmp', JSON.stringify(next), { mode: 0o600 });
        renameSync(file + '.tmp', file);
        data = next;
        return true;
      } catch {
        console.warn('Desktop preferences could not be saved.');
        return false;
      }
    },
  };
}
