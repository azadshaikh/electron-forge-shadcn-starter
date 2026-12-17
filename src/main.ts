import {
  app,
  autoUpdater,
  BrowserWindow,
  Tray,
  Menu,
  Notification,
  dialog,
  shell,
  clipboard,
  nativeTheme,
  powerMonitor,
  globalShortcut,
  protocol,
} from 'electron';
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { Desktop, type DesktopState } from './ipc/browser/starter';
import { allowDevTools, trusted, prepareSession, entry } from './main/content';
import { updater } from './main/updates';
import { prepareUpdateRestart } from './main/update-restart';
import { storage } from './main/storage';
import { menus } from './main/menu';
import { registerGlobal, saveShortcuts } from './main/shortcuts';
import { bindingIssue, defaultBindings, isShortcut } from './shared/shortcuts';
import { notificationAvailable, prepareNotification } from './main/notifications';
import {
  change,
  defaults,
  destination,
  displayLanguage,
  type Screen,
  type Settings,
} from './shared/preferences';
import config from '../app.config.json';
import { windowsIcon } from '../assets/generated/icons.json';

const checkingStartup = !app.isPackaged && process.env.FORGE_CHECK_STARTUP === '1';
// Keep an isolated smoke test from lingering if its renderer never loads.
if (checkingStartup) setTimeout(() => app.exit(1), 45000).unref();
// A product rename must keep the old settings and Chromium profile. An
// explicit test or portable profile always wins.
if (config.profileName && !app.commandLine.hasSwitch('user-data-dir')) {
  if (!/^[A-Za-z0-9][A-Za-z0-9 -]*$/.test(config.profileName)) throw new Error('Invalid profile name');
  const profile = join(app.getPath('appData'), config.profileName);
  mkdirSync(profile, { recursive: true });
  app.setPath('userData', profile);
  app.setPath('sessionData', profile);
}
const flags = config.features;
const mac = process.platform === 'darwin';
const win = process.platform === 'win32';
const recording = new WeakSet<BrowserWindow>();
let shortcutUnavailable = false;
let quitting = false;
let tray: Tray | undefined;
let data: ReturnType<typeof storage>;
let settings: Settings;
let menu: Menu;
let pending: Screen | undefined;
const updates = updater(refresh, () => prepareUpdateRestart(settings.language));
const artwork = app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'assets/generated');
const icon = join(artwork, 'icon.png');
const windowIcon = win ? join(artwork, windowsIcon) : icon;
// Windows associates notification senders and settings with the process AppUserModelID.
// Keep it stable across launches. MSIX supplies its own identity.
const windowsId = win && !process.windowsStore ? config.id + (app.isPackaged ? '' : '.dev') : undefined;
if (windowsId) app.setAppUserModelId(windowsId);
const windows = new Set<BrowserWindow>();
const canLaunch = flags.launchAtLogin && app.isPackaged && (mac || win) && !process.windowsStore;
const deepLink = (input: string) => (flags.deepLinks ? destination(input, config.scheme) : undefined);
const fromArgs = (args: string[]) => args.map(deepLink).find(Boolean);

function readLogin() {
  try {
    return canLaunch && app.getLoginItemSettings().openAtLogin;
  } catch {
    return false;
  }
}
function registered() {
  if (!app.isPackaged || !flags.deepLinks) return false;
  try {
    return !!process.windowsStore || app.isDefaultProtocolClient(config.scheme);
  } catch {
    return false;
  }
}
function runtimeInfo() {
  return {
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    node: process.versions.node,
    forge: __FORGE_VERSION__,
  };
}
function sharedState(): Omit<DesktopState, 'maximized'> {
  return {
    ...settings,
    ...runtimeInfo(),
    scheme: config.scheme,
    packaged: app.isPackaged,
    windows: windows.size,
    dark: nativeTheme.shouldUseDarkColors,
    tray: !!tray,
    launch: readLogin(),
    canLaunch,
    osManagedStartup: flags.launchAtLogin && win && !!process.windowsStore,
    canShortcut: flags.shortcut,
    shortcutUnavailable,
    deepLinks: flags.deepLinks,
    notifications: flags.notifications && notificationAvailable(win),
    protocol: registered(),
    ...updates.snapshot(settings.channel),
  };
}
function snapshot(w: BrowserWindow, state = sharedState()): DesktopState {
  return { ...state, maximized: w.isMaximized() };
}
function refresh() {
  // Read OS preferences once per broadcast, only when a window is ready.
  let state: ReturnType<typeof sharedState> | undefined;
  for (const w of windows) {
    if (
      !w.isDestroyed() &&
      !w.webContents.isLoadingMainFrame() &&
      w.webContents.getURL() &&
      trusted(w.webContents)
    ) {
      state ??= sharedState();
      Desktop.getDispatcher(w.webContents)?.dispatchChanged(snapshot(w, state));
    }
  }
}
function current() {
  return BrowserWindow.getFocusedWindow() ?? windows.values().next().value;
}
function saveOnSuspend() {
  data.save(settings, current());
}
function show(route?: Screen | 'search') {
  const w = current() ?? createWindow(route === 'search' ? 'overview' : route);
  if (w.isMinimized()) w.restore();
  w.show();
  w.focus();
  if (route) {
    const send = () => {
      if (!w.isDestroyed() && trusted(w.webContents))
        Desktop.getDispatcher(w.webContents)?.dispatchNavigate(route);
    };
    if (w.webContents.isLoadingMainFrame()) w.webContents.once('did-finish-load', send);
    else send();
  }
}
function activateGlobal() {
  // An active OS shortcut may be consumed before the recorder sees a key event.
  const w = BrowserWindow.getFocusedWindow();
  if (w && recording.has(w) && trusted(w.webContents)) {
    Desktop.getDispatcher(w.webContents)?.dispatchCapturedGlobal(settings.bindings.global);
  } else show();
}
function saveBindings(w: BrowserWindow, next: Settings) {
  const result = saveShortcuts(settings, next, activateGlobal, () => data.save(next, w));
  if (result !== 'ok') return result;
  if (next.bindings.global !== settings.bindings.global || next.shortcut !== settings.shortcut)
    shortcutUnavailable = false;
  const previous = settings.bindings;
  const { newWindow, overview, settings: openSettings } = next.bindings;
  if (
    next.bindings.search !== previous.search ||
    newWindow !== previous.newWindow ||
    overview !== previous.overview ||
    openSettings !== previous.settings
  )
    menu = menus(() => createWindow(), show, next);
  settings = next;
  refresh();
  return result;
}
function setShortcut(w: BrowserWindow, name: string, value: string) {
  if (name === 'all' && value === '') return saveBindings(w, { ...settings, bindings: defaultBindings });
  if (!isShortcut(name) || (name === 'global' && !flags.shortcut)) return 'invalid';
  const binding = value || defaultBindings[name];
  const issue = bindingIssue(settings.bindings, name, binding);
  if (issue) return issue;
  return saveBindings(w, { ...settings, bindings: { ...settings.bindings, [name]: binding } });
}
function set(w: BrowserWindow, key: string, value: string) {
  if (key === 'launch') {
    if (!canLaunch || !['true', 'false'].includes(value)) return false;
    app.setLoginItemSettings({ openAtLogin: value === 'true' });
    refresh();
    return readLogin() === (value === 'true');
  }
  if (key === 'background' && !tray) return false;
  if (key === 'shortcut' && !flags.shortcut) return false;
  if (['channel', 'automatic'].includes(key)) {
    const state = updates.snapshot(settings.channel);
    if (!state.updates || !['idle', 'current', 'error'].includes(state.status)) return false;
  }
  const next = change(settings, key, value === 'true' ? true : value === 'false' ? false : value);
  if (!next) return false;
  if (key === 'shortcut') return saveBindings(w, next) === 'ok';
  if (!data.save(next, w)) return false;
  settings = next;
  if (key === 'theme') nativeTheme.themeSource = settings.theme as 'light' | 'dark' | 'system';
  if (key === 'language') menu = menus(() => createWindow(), show, settings);
  if (key === 'automatic' || key === 'channel') updates.schedule(settings.channel, settings.automatic);
  refresh();
  return true;
}
async function action(w: BrowserWindow, command: string) {
  switch (command) {
    case 'new':
      createWindow();
      break;
    case 'minimize':
      w.minimize();
      break;
    case 'maximize':
      if (w.isMaximized()) w.unmaximize();
      else w.maximize();
      break;
    case 'close':
      setImmediate(() => {
        if (!w.isDestroyed()) w.close();
      });
      break;
    case 'quit':
      setImmediate(() => app.quit());
      break;
    case 'notify': {
      if (!flags.notifications || !(await prepareNotification(windowsId))) return 'unavailable';
      const note = new Notification({
        title: app.getName(),
        body:
          displayLanguage(settings.language, app.getLocale()) === 'es'
            ? 'Haz clic para volver a tu ventana.'
            : 'Click to return to your workspace.',
        icon,
      });
      note.once('click', () => show('native'));
      note.show();
      break;
    }
    case 'file': {
      const result = await dialog.showOpenDialog(w, { properties: ['openFile'] });
      return result.canceled ? 'cancelled' : 'file:' + basename(result.filePaths[0]);
    }
    case 'copy': {
      const s = runtimeInfo();
      clipboard.writeText(
        [
          s.name + ' ' + s.version,
          s.platform + ' ' + s.arch,
          'Electron ' + s.electron,
          'Chromium ' + s.chromium,
          'Node ' + s.node,
          'Forge ' + s.forge,
        ].join('\n'),
      );
      break;
    }
    case 'link':
      if (!flags.deepLinks) return 'unavailable';
      clipboard.writeText(config.scheme + '://settings');
      break;
    case 'register':
      if (
        !flags.deepLinks ||
        !app.isPackaged ||
        !win ||
        process.windowsStore ||
        !app.setAsDefaultProtocolClient(config.scheme)
      )
        return 'unavailable';
      refresh();
      break;
    case 'updates':
      return updates.check(settings.channel) ? 'ok' : 'unavailable';
    case 'restart':
      return updates.install();
    case 'github':
    case 'releases': {
      if (!/^[\w.-]+\/[\w.-]+$/.test(config.repository)) return 'unavailable';
      await shell.openExternal(
        'https://github.com/' + config.repository + (command === 'releases' ? '/releases' : ''),
      );
      break;
    }
    default:
      throw new Error('Unsupported desktop action');
  }
  return 'ok';
}
function createWindow(page: Screen = 'overview') {
  const w = new BrowserWindow({
    ...data.start,
    minWidth: 820,
    minHeight: 590,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1b1b1d' : '#fcfcfc',
    title: app.getName(),
    icon: windowIcon,
    frame: mac,
    titleBarStyle: mac ? 'hiddenInset' : 'hidden',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      devTools: allowDevTools,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
    },
  });
  // Windows groups windows using shell metadata. BrowserWindow.icon alone
  // leaves the development executable's Electron icon on the taskbar.
  if (windowsId) {
    const executable = '"' + process.execPath + '"';
    w.setAppDetails({
      // Give Explorer a fresh taskbar group in development without changing
      // the notification sender on every launch.
      appId: app.isPackaged ? windowsId : windowsId + '.' + process.pid,
      appIconPath: windowIcon,
      appIconIndex: 0,
      relaunchDisplayName: app.getName(),
      relaunchCommand: app.isPackaged ? executable : executable + ' "' + app.getAppPath() + '"',
    });
  }
  if (!mac) w.setMenuBarVisibility(false);
  windows.add(w);
  const contents = w.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Vite can request a reload during the initial module fetch. Cancelling
  // that navigation can leave Chromium with an empty document.
  contents.on('will-navigate', (event) => {
    if (!trusted(contents) || event.url !== contents.getURL()) event.preventDefault();
  });
  contents.on('will-attach-webview', (e) => e.preventDefault());
  contents.on('page-title-updated', (e) => e.preventDefault());
  function recordShortcut(active: boolean) {
    if (active) recording.add(w);
    else recording.delete(w);
    contents.setIgnoreMenuShortcuts(active);
  }
  w.on('blur', () => {
    if (recording.has(w) && !contents.isDestroyed()) recordShortcut(false);
  });
  contents.on('did-start-navigation', (details) => {
    if (details.isMainFrame && !details.isSameDocument && recording.has(w)) recordShortcut(false);
  });
  const assertTrusted = () => {
    if (!windows.has(w) || !trusted(contents)) throw new Error('Untrusted frame');
  };
  Desktop.for(contents).setImplementation({
    Read() {
      assertTrusted();
      return snapshot(w);
    },
    Change(key, value) {
      assertTrusted();
      return set(w, key, value);
    },
    SetShortcut(name, value) {
      assertTrusted();
      return setShortcut(w, name, value);
    },
    RecordShortcut(active) {
      assertTrusted();
      recordShortcut(active);
      return true;
    },
    Perform(command) {
      assertTrusted();
      return action(w, command);
    },
    ShowMenu(section, left, top) {
      assertTrusted();
      // Only named top-level sections can be opened from the title bar.
      const submenu = menu.items.find((item) => item.id === section)?.submenu;
      if (mac || !section || !submenu) return false;
      // DOM coordinates are CSS pixels. Electron positions the native menu in window DIPs.
      const zoom = contents.getZoomFactor();
      const x = Math.round(left * zoom);
      const y = Math.round(top * zoom);
      const [width, height] = w.getContentSize();
      if (!(left >= 0 && top >= 0 && x < width && y < height)) return false;
      return new Promise<boolean>((resolve) => {
        submenu.popup({ window: w, x, y, callback: () => resolve(true) });
      });
    },
  });
  w.on('maximize', refresh);
  w.on('unmaximize', refresh);
  w.once('ready-to-show', () => w.show());
  w.on('close', (e) => {
    if (windows.size === 1) {
      data.save(settings, w);
      if (!quitting && settings.background && tray && !contents.isCrashed()) {
        e.preventDefault();
        w.hide();
      }
    }
  });
  w.once('closed', () => {
    windows.delete(w);
    refresh();
  });
  contents.on('render-process-gone', (_e, details) => {
    if (!quitting && details.reason !== 'clean-exit') console.error('Renderer stopped', details.reason);
  });
  void w.loadURL(entry + '#' + page);
  refresh();
  return w;
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  pending = fromArgs(process.argv);
  app.on('second-instance', (_e, args) => {
    const page = fromArgs(args);
    if (data) show(page);
    else pending = page;
  });
  app.on('open-url', (event, url) => {
    event.preventDefault();
    const page = deepLink(url);
    if (page) {
      if (data) show(page);
      else pending = page;
    }
  });
  app.on('before-quit', () => {
    quitting = true;
  });
  autoUpdater.on('before-quit-for-update', () => {
    quitting = true;
  });
  app.on('will-quit', () => {
    powerMonitor.off('suspend', saveOnSuspend);
    powerMonitor.off('resume', refresh);
    globalShortcut.unregisterAll();
    updates.dispose();
    tray?.destroy();
  });
  app.on('window-all-closed', () => {
    if (!mac) app.quit();
  });
  app
    .whenReady()
    .then(() => {
      prepareSession();
      data = storage();
      settings = data.settings;
      nativeTheme.themeSource = settings.theme as 'system' | 'light' | 'dark';
      nativeTheme.on('updated', refresh);
      powerMonitor.on('suspend', saveOnSuspend);
      powerMonitor.on('resume', refresh);
      menu = menus(() => createWindow(), show, settings);
      if (flags.tray) {
        try {
          tray = new Tray(icon);
          tray.setToolTip(app.getName());
          tray.setContextMenu(
            Menu.buildFromTemplate([
              { label: 'Show ' + app.getName(), click: () => show() },
              { label: 'New Window', click: () => createWindow() },
              { type: 'separator' },
              { label: 'Quit', click: () => app.quit() },
            ]),
          );
          tray.on('click', () => show());
        } catch {
          tray?.destroy();
          tray = undefined;
        }
      }
      if (!tray) settings.background = defaults.background;
      if (!flags.shortcut) settings.shortcut = false;
      if (settings.shortcut && !registerGlobal(settings.bindings.global, activateGlobal)) {
        shortcutUnavailable = true;
        settings.shortcut = false;
      }
      createWindow(pending);
      app.on('activate', () => show());
      updates.schedule(settings.channel, settings.automatic);
    })
    .catch(() => {
      console.error('Desktop startup failed');
      app.exit(1);
    });
}
