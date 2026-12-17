import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { prepareUpdateRestart, trackUnsavedWork } from '../src/main/update-restart';
import { updater } from '../src/main/updates';

const { engine, prompt } = await vi.hoisted(async () => {
  const { EventEmitter } = await import('node:events');
  return {
    engine: Object.assign(new EventEmitter(), {
      setFeedURL: vi.fn(),
      checkForUpdates: vi.fn(),
      quitAndInstall: vi.fn(),
    }),
    prompt: vi.fn(),
  };
});
vi.mock('electron', () => ({
  app: { isPackaged: true, getLocale: () => 'en-US' },
  autoUpdater: engine,
  dialog: { showMessageBox: prompt },
}));
vi.mock('../app.config.json', () => ({
  default: { features: { updates: true }, updateBase: 'https://updates.example.test' },
}));

const stop: Array<() => void> = [];
function controller(platform: 'win32' | 'darwin' | 'linux' = 'win32') {
  vi.stubGlobal('process', { ...process, platform, arch: 'x64', windowsStore: platform === 'win32' });
  const service = updater(vi.fn(), () => prepareUpdateRestart('en'));
  stop.push(service.dispose);
  return service;
}
function downloaded() {
  const service = controller();
  expect(service.check('stable')).toBe(true);
  engine.emit('update-available');
  engine.emit('update-downloaded', {}, 'Bug fixes', '1.1.0');
  return service;
}
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const dispose of stop.splice(0)) dispose();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it('checks only when opted in, separates channels and rejects overlapping checks', () => {
  const service = controller();
  service.schedule('stable', false);
  expect(engine.checkForUpdates).not.toHaveBeenCalled();
  service.schedule('beta', true);
  expect(engine.setFeedURL).toHaveBeenCalledWith({
    url: 'https://updates.example.test/beta/win32-x64.json',
    allowAnyVersion: false,
  });
  const period = 4 * 60 * 60 * 1000;
  vi.advanceTimersByTime(period);
  expect(engine.checkForUpdates).toHaveBeenCalledTimes(1);
  engine.emit('update-not-available');
  vi.advanceTimersByTime(period);
  expect(engine.checkForUpdates).toHaveBeenCalledTimes(2);
  engine.emit('update-not-available');
  service.schedule('beta', false);
  vi.advanceTimersByTime(period);
  expect(engine.checkForUpdates).toHaveBeenCalledTimes(2);
  service.dispose();
  expect(engine.listenerCount('update-downloaded')).toBe(0);
});

it('uses a macOS JSON feed and recovers from offline checks and failed downloads', async () => {
  const service = controller('darwin');
  engine.checkForUpdates.mockImplementationOnce(() => {
    throw new Error('offline');
  });
  expect(service.check('stable')).toBe(false);
  expect(service.snapshot('stable').status).toBe('error');
  expect(service.check('stable')).toBe(true);
  expect(engine.setFeedURL).toHaveBeenCalledWith({
    url: 'https://updates.example.test/stable/darwin-x64.json',
    serverType: 'json',
  });
  engine.emit('update-available');
  expect(service.snapshot('stable').status).toBe('downloading');
  engine.emit('error', new Error('download interrupted'));
  engine.emit('update-downloaded', {}, 'stale completion', '1.1.0');
  expect(service.snapshot('stable')).toMatchObject({ status: 'error', notes: '' });
  expect(await service.install()).toBe('unavailable');
  expect(engine.quitAndInstall).not.toHaveBeenCalled();
  expect(service.check('stable')).toBe(true);
  engine.emit('update-not-available');
  expect(service.snapshot('stable').status).toBe('current');
});

it('leaves Linux updates to the package manager', () => {
  const service = controller('linux');
  service.schedule('stable', true);
  expect(service.check('stable')).toBe(false);
  expect(engine.checkForUpdates).not.toHaveBeenCalled();
});

it('defers restart until requested and skips the dialog when there are no changes', async () => {
  const service = downloaded();
  expect(service.snapshot('stable')).toMatchObject({ status: 'ready', notes: '1.1.0 · Bug fixes' });
  expect(engine.quitAndInstall).not.toHaveBeenCalled();
  expect(await service.install()).toBe('ok');
  expect(prompt).not.toHaveBeenCalled();
  expect(engine.quitAndInstall).toHaveBeenCalledOnce();
});

it('cancels safely, allows retry after a failed save and prevents parallel restarts', async () => {
  const service = downloaded();
  let dirty = true;
  const save = vi.fn(async () => {
    dirty = false;
  });
  stop.push(trackUnsavedWork({ isDirty: () => dirty, save }));
  prompt.mockResolvedValueOnce({ response: 1 }).mockResolvedValue({ response: 0 });
  expect(await service.install()).toBe('cancelled');
  expect(save).not.toHaveBeenCalled();
  save.mockRejectedValueOnce(new Error('disk full'));
  expect(await service.install()).toBe('unavailable');
  expect(service.snapshot('stable').status).toBe('ready');
  expect(engine.quitAndInstall).not.toHaveBeenCalled();
  const pending = service.install();
  expect(await service.install()).toBe('unavailable');
  expect(await pending).toBe('ok');
  expect(engine.quitAndInstall).toHaveBeenCalledOnce();
  expect(dirty).toBe(false);
});

it('keeps the app open when a different window changes while saving', async () => {
  const service = downloaded();
  let dirty = false;
  let first = true;
  stop.push(
    trackUnsavedWork({
      isDirty: () => dirty,
      save: async () => {
        dirty = false;
      },
    }),
  );
  stop.push(
    trackUnsavedWork({
      isDirty: () => first,
      save: async () => {
        first = false;
        dirty = true;
      },
    }),
  );
  prompt.mockResolvedValue({ response: 0 });
  expect(await service.install()).toBe('cancelled');
  expect(engine.quitAndInstall).not.toHaveBeenCalled();
  expect(await service.install()).toBe('ok');
  expect(engine.quitAndInstall).toHaveBeenCalledOnce();
});
