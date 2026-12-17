import { app, autoUpdater } from 'electron';
import config from '../../app.config.json';
import { feed } from '../shared/preferences';

export function updater(notify: () => void, beforeRestart: () => Promise<boolean>) {
  let status = 'idle';
  let notes = '';
  let timer: NodeJS.Timeout | undefined;
  const location = (channel: string) =>
    config.features.updates &&
    app.isPackaged &&
    feed(config.updateBase, process.platform, process.arch, channel, !!process.windowsStore);
  const set = (value: string) => {
    status = value;
    notify();
  };
  function check(channel: string) {
    const url = location(channel);
    if (!url || !['idle', 'current', 'error'].includes(status)) return false;
    notes = '';
    set('checking');
    try {
      autoUpdater.setFeedURL({
        url,
        ...(process.platform === 'darwin'
          ? { serverType: 'json' as const }
          : { allowAnyVersion: false }),
      });
      autoUpdater.checkForUpdates();
    } catch {
      set('error');
      return false;
    }
    return true;
  }
  const isPreparing = () => status === 'preparing';
  const failed = () => set('error');
  const available = () => set('downloading');
  const current = () => set('current');
  function downloaded(_event: Electron.Event, details: string, title: string) {
    if (!['checking', 'downloading'].includes(status)) return;
    notes = [title, details].filter(Boolean).join(' · ').slice(0, 1600);
    set('ready');
  }
  if (location('stable')) {
    autoUpdater.on('error', failed);
    autoUpdater.on('update-available', available);
    autoUpdater.on('update-not-available', current);
    autoUpdater.on('update-downloaded', downloaded);
  }
  return {
    check,
    snapshot(channel: string) {
      return { updates: !!location(channel), status, notes };
    },
    schedule(channel: string, automatic: boolean) {
      clearInterval(timer);
      if (automatic && location(channel)) {
        timer = setInterval(() => check(channel), 4 * 60 * 60 * 1000);
        timer.unref();
        check(channel);
      }
    },
    async install() {
      if (status !== 'ready') return 'unavailable';
      set('preparing');
      try {
        const ready = await beforeRestart();
        if (!isPreparing()) return 'unavailable';
        if (!ready) {
          set('ready');
          return 'cancelled';
        }
        autoUpdater.quitAndInstall();
        return 'ok';
      } catch {
        if (isPreparing()) set('ready');
        return 'unavailable';
      }
    },
    dispose() {
      clearInterval(timer);
      status = 'disposed';
      autoUpdater.off('error', failed);
      autoUpdater.off('update-available', available);
      autoUpdater.off('update-not-available', current);
      autoUpdater.off('update-downloaded', downloaded);
    },
  };
}
