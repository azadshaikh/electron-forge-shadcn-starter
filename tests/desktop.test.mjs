import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import config from '../app.config.json' with { type: 'json' };
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { _electron as electron } from 'playwright';
import pkg from '../package.json' with { type: 'json' };
import { testPackage } from '../scripts/desktop-package.mjs';
import { checkLifecycle, checkPowerCycle } from './desktop-lifecycle.mjs';

const name = pkg.productName;
const { dir, executablePath } = testPackage();
test('packaged sandbox, shell, IPC, shared state and background mode', { timeout: 95000 }, async (t) => {
  const profile = await mkdtemp(join(tmpdir(), 'forge-starter-'));
  t.after(() => rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
  const launched = performance.now();
  const launch = () =>
    electron.launch({
      executablePath,
      chromiumSandbox: true,
      args: ['--user-data-dir=' + profile],
      timeout: 18000,
    });
  const app = await launch();
  try {
    const page = await app.firstWindow({ timeout: 10000 });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.name + ': ' + e.message.slice(0, 125)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 159));
    });
    try {
      await page.getByRole('heading', { name: 'Desktop playground' }).waitFor();
    } catch (e) {
      t.diagnostic(
        'Window ' +
          page.url().slice(0, 65) +
          ' ' +
          (await page.locator('body').innerText()).slice(0, 120),
      );
      t.diagnostic('Renderer errors ' + JSON.stringify(errors));
      throw e;
    }
    t.diagnostic(
      'Playwright launch to Overview heading: ' + Math.round(performance.now() - launched) + ' ms',
    );
    assert.ok(await app.evaluate(({ app }) => app.isPackaged));
    assert.equal(await app.evaluate(({ app }) => app.commandLine.hasSwitch('no-sandbox')), false);
    assert.equal(await page.title(), name);
    const brand = page.locator('#primary-sidebar footer button + .brand');
    assert.equal(await brand.locator('strong').textContent(), name);
    const mark = page.locator('.titlebar > img:first-child');
    assert.equal(await brand.locator('img').getAttribute('src'), await mark.getAttribute('src'));
    assert.equal(await mark.getAttribute('alt'), name);
    assert.ok(await mark.evaluate((img) => img.complete && img.naturalWidth > 0 && !img.draggable));
    const colors = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return ['--primary', '--secondary'].map((name) => style.getPropertyValue(name).trim());
    });
    assert.deepEqual(colors, [config.primaryColor, config.secondaryColor]);
    assert.equal(await page.evaluate(() => window.starter.Desktop.Change('accent', 'forest')), false);
    if (process.platform === 'win32') {
      const { windowsIcon } = JSON.parse(await readFile('assets/generated/icons.json', 'utf8'));
      assert.deepEqual(
        await readFile(join(dir, 'resources', windowsIcon)),
        await readFile('assets/generated/icon.ico'),
      );
    }
    const window = await app.browserWindow(page);
    const prefs = await window.evaluate((w) => {
      const { sandbox, contextIsolation, nodeIntegration } = w.webContents.getLastWebPreferences();
      return { sandbox, contextIsolation, nodeIntegration };
    });
    assert.deepEqual(prefs, { sandbox: true, contextIsolation: true, nodeIntegration: false });
    const hasDevToolsMenu = await app.evaluate(({ Menu }) => {
      const view = Menu.getApplicationMenu().items.find((item) => item.label === 'View');
      return view.submenu.items.some((item) => item.role === 'toggledevtools');
    });
    assert.equal(hasDevToolsMenu, false);
    const opened = await window.evaluate(({ webContents }) => {
      webContents.openDevTools();
      return webContents.isDevToolsOpened() || !!webContents.devToolsWebContents;
    });
    assert.equal(opened, false, 'Packaged windows must reject DevTools');
    assert.equal(await page.locator('.titlebar').evaluate((bar) => bar.offsetHeight), 36);
    if (process.platform === 'darwin') {
      assert.equal(await page.locator('.titlebar-nav [aria-haspopup], .caption').count(), 0);
      const menus = await app.evaluate(({ Menu }) =>
        Menu.getApplicationMenu().items.map((item) => item.id),
      );
      for (const id of ['file', 'edit', 'view', 'help']) assert.ok(menus.includes(id));
    } else {
      await checkApplicationMenu(app, page, window);
      const maximize = page.getByRole('button', { name: 'Maximize', exact: true });
      await maximize.hover();
      const flush = await maximize.evaluate((button) => {
        const bar = button.closest('header');
        const divider =
          bar.getBoundingClientRect().bottom - parseFloat(getComputedStyle(bar).borderBottomWidth);
        const style = getComputedStyle(button);
        const inset = style.backgroundClip === 'border-box' ? 0 : parseFloat(style.borderBottomWidth);
        const edge = button.getBoundingClientRect().bottom - inset;
        return Math.round(edge * devicePixelRatio) === Math.round(divider * devicePixelRatio);
      });
      assert.ok(flush, 'Maximize hover should meet the title bar divider');
    }
    assert.equal(await page.evaluate(() => typeof window.require), 'undefined');
    assert.equal(await page.evaluate(() => window.starter.Desktop.Change('theme', 'other')), false);
    assert.equal(await page.evaluate(() => window.starter.Desktop.Change('__proto__', 'true')), false);
    if (process.env.SAVE_PREVIEW)
      await page.screenshot({ path: '.local/overview.png', animations: 'disabled', scale: 'css' });
    await checkLifecycle(app, page, profile, t);
    await checkNavigation(app, page, t);
    const second = app.waitForEvent('window', { timeout: 7500 });
    await page.getByRole('button', { name: 'New window' }).click();
    const other = await second;
    other.setDefaultTimeout(6000);
    await other.getByText('Desktop playground').waitFor();
    await windowBadge(page, 2);
    await windowBadge(other, 2);
    await checkShortcuts(app, page, other, profile);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('link', { name: 'Appearance' }).click();
    await page.getByText('Dark', { exact: true }).click();
    assert.equal(await page.getByText('Accent', { exact: true }).count(), 0);
    await other.locator('html.dark').waitFor();
    await checkKeycaps(other.locator('#primary-sidebar'));
    await page.locator('button[aria-pressed=true]').filter({ hasText: 'Dark' }).waitFor();
    if (process.env.SAVE_PREVIEW)
      await page.screenshot({ path: '.local/appearance.png', animations: 'disabled', scale: 'css' });
    await page.getByRole('link', { name: 'General' }).click();
    await page.getByRole('combobox', { name: 'Theme' }).selectOption('light');
    await other.locator('html:not(.dark)').waitFor();
    await page.getByRole('combobox', { name: 'Theme' }).selectOption('dark');
    await other.locator('html.dark').waitFor();
    await page.getByRole('combobox', { name: 'Language' }).selectOption('es');
    await other.getByRole('heading', { name: 'Taller de escritorio' }).waitFor();
    // Playwright can change an inactive renderer. Native menus target the OS-focused window.
    const otherWindow = await app.browserWindow(other);
    const otherFocused = await otherWindow.evaluate((w) => w.isFocused());
    const [active, inactive] = otherFocused ? [other, page] : [page, other];
    assert.equal(await searchMenu(app, true, 'Buscar…'), 'CommandOrControl+K');
    await active.getByRole('dialog', { name: 'Buscar' }).waitFor();
    assert.equal(await inactive.getByRole('dialog').count(), 0);
    await active.keyboard.press('Escape');
    await active.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en');
    assert.equal(await searchMenu(app), 'CommandOrControl+K');
    await page.getByRole('link', { name: 'Updates', exact: true }).click();
    const releases = page.getByRole('button', { name: 'View releases' });
    await releases.waitFor();
    const alignRight = await releases.evaluate((button) => {
      const row = button.closest('.settings-row');
      const edge = row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight);
      return Math.abs(edge - button.getBoundingClientRect().right) < 1;
    });
    assert.ok(alignRight, 'Release action aligns with the right edge of the other controls');
    await page.getByRole('link', { name: 'Native features' }).click();
    const copyLink = page.getByRole('button', { name: 'Copy link' });
    await copyLink.waitFor();
    assert.equal(await copyLink.isEnabled(), config.features.deepLinks);
    if (config.features.deepLinks) await page.getByText(config.scheme + '://settings ·').waitFor();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await other.close();
    await windowBadge(page, 1);
    const background = page.getByRole('switch', { name: 'Keep running when the window closes' });
    if (await background.isEnabled()) {
      await background.click();
      await page.locator('[role=switch][aria-checked=true]').waitFor();
      await window.evaluate((w) => w.close());
      assert.equal(await window.evaluate((w) => w.isVisible()), false);
    }
    // Exercise the single-instance lock without registering a protocol in the OS.
    if (config.features.deepLinks && process.platform === 'win32') {
      await promisify(execFile)(
        executablePath,
        ['--user-data-dir=' + profile, config.scheme + '://appearance'],
        { timeout: 10000, windowsHide: true },
      );
      await page.getByRole('heading', { name: 'Appearance' }).waitFor();
      assert.equal(await window.evaluate((w) => w.isVisible()), true);
      assert.equal(app.windows().length, 1);
    }
    const saved = JSON.parse(await readFile(join(profile, 'desktop.json'), 'utf8'));
    assert.equal(saved.settings.theme, 'dark');
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
  }

  // Launch a new process against the same isolated profile, including when the last window hid.
  const restarted = await launch();
  try {
    const page = await restarted.firstWindow({ timeout: 10000 });
    page.setDefaultTimeout(6000);
    await page.getByRole('heading', { name: 'Desktop playground' }).waitFor();
    await page.locator('html.dark').waitFor();
    const state = await page.evaluate(() => window.starter.Desktop.Read());
    assert.equal(state.theme, 'dark');
    assert.equal(state.windows, 1);
    await checkPowerCycle(restarted, page, profile);
    t.diagnostic('Relaunch restored the saved theme in one window and handled another power cycle.');
  } finally {
    await restarted.close();
  }
});

async function windowBadge(page, total) {
  const badge = page.locator('#primary-sidebar a[href="#windows"] [data-slot="badge"]');
  await badge.filter({ hasText: new RegExp('^' + total + '$') }).waitFor();
  return badge;
}

// Observe a complete navigation. The initial launch can precede Playwright's
// request listener. Report sizes without imposing a machine-specific time limit.
async function measureOverview(page, sidebar, t) {
  const scripts = new Set();
  function observe(request) {
    const url = new URL(request.url());
    if (url.protocol === 'app:' && url.pathname.endsWith('.js')) scripts.add(url.pathname);
  }
  page.on('request', observe);
  await page.reload();
  await sidebar.waitFor();
  page.off('request', observe);

  const assets = resolve('.vite/renderer/main_window/assets');
  let initial = 0;
  let total = 0;
  for (const file of await readdir(assets)) {
    if (!file.endsWith('.js')) continue;
    const { size } = await stat(join(assets, file));
    total += size;
    if (scripts.has('/assets/' + file)) initial += size;
  }
  assert.ok(initial > 0, 'Expected packaged Overview scripts');
  t.diagnostic(`Renderer JS: ${initial} bytes on Overview, ${total} bytes across all pages`);
}

async function searchMenu(app, activate = false, label = 'Search…') {
  return app.evaluate(
    ({ Menu, BrowserWindow }, { activate, label }) => {
      const view = Menu.getApplicationMenu().getMenuItemById('view');
      const item = view.submenu.items.find((entry) => entry.visible);
      if (item?.id !== 'search' || !item.enabled || item.label !== label)
        throw new Error('View must start with an available ' + label + ' command');
      if (activate) item.click({}, BrowserWindow.getFocusedWindow(), {});
      return item.accelerator;
    },
    { activate, label },
  );
}

async function checkKeycaps(container) {
  const keys = container.locator('kbd[data-slot="kbd"]');
  await keys.first().waitFor();
  assert.ok(
    await keys.evaluateAll((elements) =>
      elements.every((key) => {
        const style = getComputedStyle(key);
        return (
          key.offsetHeight === 20 &&
          key.offsetWidth >= 20 &&
          parseFloat(style.borderBottomWidth) > 0 &&
          style.boxShadow.includes('0px 1px 0px')
        );
      }),
    ),
    'Shortcut keys have a border and a raised bottom edge',
  );
}

async function checkNavigation(app, page, t) {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const sidebar = page.locator('#primary-sidebar');
  const nav = page.getByRole('navigation', { name: 'Application' });
  const start = (await nav.boundingBox()).x;
  const mark = page.locator('.titlebar > img:first-child');
  const icon = await mark.boundingBox();
  if (process.platform === 'darwin') assert.ok(icon.x >= 74);
  else assert.ok(icon.x >= 0 && icon.x <= 16);
  const toggle = nav.getByRole('button').first();
  assert.equal(await toggle.getAttribute('aria-controls'), 'navigation');
  const checkToggle = async (open) => {
    assert.equal(await toggle.getAttribute('aria-expanded'), String(open));
    const pane = toggle.locator('svg path[fill]');
    assert.ok(
      await pane.evaluate((el, filled) => {
        const style = getComputedStyle(el);
        return style.fill === (filled ? style.color : 'none');
      }, open),
      'Only an open sidebar should fill the left pane of the icon',
    );
  };
  await checkToggle(true);
  const gap = (await toggle.boundingBox()).x - (icon.x + icon.width);
  assert.ok(gap >= 4 && gap <= 12, 'Keep the sidebar toggle next to the app icon');
  assert.equal(await mark.evaluate((el) => getComputedStyle(el).webkitAppRegion), 'drag');
  assert.equal(await toggle.evaluate((el) => getComputedStyle(el).webkitAppRegion), 'no-drag');
  await checkKeycaps(sidebar);
  const keys = sidebar.locator('[data-slot="kbd-group"]');
  assert.equal(await keys.textContent(), mod === 'Meta' ? '⌘,' : 'Ctrl,');
  const badge = await windowBadge(page, 1);
  assert.equal(await badge.getAttribute('data-variant'), 'outline');
  await sidebar.getByRole('link', { name: 'Windows', exact: true }).click();
  await page.getByRole('heading', { name: 'Windows', exact: true }).waitFor();
  assert.equal(await badge.getAttribute('data-variant'), 'default');
  const pill = await badge.boundingBox();
  assert.ok(pill.width >= pill.height && pill.height === 20);
  await sidebar.getByRole('link', { name: 'Overview', exact: true }).click();
  await page.getByRole('heading', { name: 'Desktop playground' }).waitFor();
  const separator = page.getByRole('separator', { name: 'Resize sidebar' });
  const grip = separator.locator(':scope > div');
  const line = await separator.boundingBox();
  const notch = await grip.boundingBox();
  assert.ok(notch && notch.width > line.width && notch.height === 24);
  for (const [position, length] of [
    ['x', 'width'],
    ['y', 'height'],
  ]) {
    const middle = (rect) => rect[position] + rect[length] / 2;
    assert.ok(Math.abs(middle(notch) - middle(line)) < 1, 'Grip centered on the divider');
  }
  const drag = async (x) => {
    const box = await grip.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.up();
  };
  await drag(12);
  assert.ok(Math.abs((await sidebar.boundingBox()).width - 200) < 2);
  await separator.press('ArrowRight');
  assert.ok((await sidebar.boundingBox()).width > 200);
  await drag(256);
  const width = (await sidebar.boundingBox()).width;
  assert.ok(Math.abs(width - 256) < 2);
  await measureOverview(page, sidebar, t);
  assert.ok(Math.abs((await sidebar.boundingBox()).width - width) < 2);

  await page.keyboard.press(mod + '+,');
  await page.getByRole('heading', { name: 'General' }).waitFor();
  assert.equal((await nav.boundingBox()).x, start);
  assert.equal(await page.locator('.settings-sidebar [aria-controls="navigation"]').count(), 0);
  await nav.getByRole('button', { name: 'Hide sidebar' }).click();
  await sidebar.waitFor({ state: 'hidden' });
  await grip.waitFor({ state: 'hidden' });
  await checkToggle(false);
  assert.deepEqual(await mark.boundingBox(), icon);
  assert.equal((await nav.boundingBox()).x, start);
  await page.keyboard.press(mod + '+b');
  await sidebar.waitFor();
  await grip.waitFor();
  await checkToggle(true);
  assert.ok(Math.abs((await sidebar.boundingBox()).width - width) < 2);
  assert.equal(await sidebar.locator('footer button').count(), 1);
  assert.equal(await page.locator('.settings-sidebar input').count(), 0);
  const sections = page.getByRole('navigation', { name: 'Settings sections' });
  assert.deepEqual(await sections.getByRole('link').allTextContents(), [
    'General',
    'Appearance',
    'Shortcuts',
    'Updates',
  ]);
  await sections.getByRole('link', { name: 'Shortcuts' }).click();
  await page.getByRole('heading', { name: 'Shortcuts', exact: true }).waitFor();
  await checkKeycaps(page.locator('.shortcut-control'));
  // No wait between the first shortcut and typing. Search must be ready.
  await page.keyboard.press(mod + '+k');
  await page.keyboard.type('language');
  const palette = page.getByRole('dialog');
  const input = palette.getByRole('combobox');
  await input.waitFor();
  assert.equal(await input.inputValue(), 'language');
  await input.fill('');
  const dismiss = palette.getByRole('button', { name: 'Close search' });
  assert.equal(await dismiss.textContent(), 'Esc');
  const hints = palette.locator('footer');
  assert.deepEqual(await hints.locator('kbd[data-slot="kbd"]').allTextContents(), ['↑', '↓', '↵']);
  await checkKeycaps(palette);
  await hints.getByText('Navigate').waitFor();
  await hints.getByText('Select').waitFor();
  const selected = palette.getByRole('option', { selected: true });
  await selected.filter({ hasText: 'Overview' }).waitFor();
  await page.keyboard.press('ArrowDown');
  await selected.filter({ hasText: 'Windows' }).waitFor();
  await page.keyboard.press('ArrowUp');
  await selected.filter({ hasText: 'Overview' }).waitFor();
  await input.fill('no matching command');
  await palette.getByText('No results found.').waitFor();
  assert.equal(await hints.count(), 0);
  await page.keyboard.press('Enter');
  assert.ok(await palette.isVisible());
  await input.fill('language');
  await hints.getByText('Select').waitFor();
  assert.equal(await hints.getByText('Navigate').count(), 0);
  await page.getByRole('option', { name: /General/ }).waitFor();
  await page.keyboard.press('Enter');
  await page.getByRole('combobox', { name: 'Language' }).waitFor();
  const general = sections.getByRole('link', { name: 'General' });
  await general.focus();
  assert.equal(await searchMenu(app, true), 'CommandOrControl+K');
  await input.waitFor();
  await dismiss.click();
  await palette.waitFor({ state: 'hidden' });
  assert.ok(await general.evaluate((el) => document.activeElement === el));
  await page.keyboard.press(mod + '+k');
  await input.waitFor();
  await page.keyboard.press('Escape');
  await palette.waitFor({ state: 'hidden' });
  assert.ok(await general.evaluate((el) => document.activeElement === el));
  await page.keyboard.press(mod + '+k');
  await input.waitFor();
  await dismiss.press('Enter');
  await palette.waitFor({ state: 'hidden' });
  await checkSettingsFooter(page);
  const version = page.getByRole('link', { name: 'Open Updates · ' + pkg.version });
  await version.click();
  await page.getByRole('heading', { name: 'Updates', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Overview' }).click();
}

async function checkSettingsFooter(page) {
  const footer = page.locator('.settings-sidebar footer');
  assert.equal(await footer.locator('a span').textContent(), pkg.version);
  assert.equal(await footer.locator('a[href="#updates"] svg').count(), 1);
  const repo = footer.getByRole('button', { name: /GitHub/ });
  await repo.waitFor();
  assert.equal(await footer.getByRole('button').count(), 1);
  const box = await footer.boundingBox();
  assert.ok(box.height <= 62, 'Keep the sticky footer compact');
  assert.ok(Math.abs(box.y + box.height - (await page.evaluate(() => innerHeight))) < 2);
  const github = await repo.boundingBox();
  const version = await footer.locator('a').boundingBox();
  assert.ok(
    version.x >= github.x + github.width &&
      Math.abs(version.y + version.height / 2 - github.y - github.height / 2) < 1,
    'The version and GitHub share a single row',
  );
}

async function checkApplicationMenu(app, page, window) {
  const nav = page.locator('.titlebar').getByRole('navigation', { name: 'Application' });
  const buttons = nav.getByRole('button');
  assert.equal(await buttons.first().getAttribute('aria-controls'), 'navigation');
  assert.equal(await page.getByRole('button', { name: 'Application menu' }).count(), 0);
  const triggers = nav.locator('[aria-haspopup="menu"]');
  const names = ['File', 'Edit', 'View', 'Help'];
  assert.deepEqual(await triggers.allTextContents(), names);
  await triggers.first().press('ArrowLeft');
  assert.ok(await triggers.last().evaluate((el) => document.activeElement === el));
  await triggers.last().press('ArrowRight');
  assert.ok(await triggers.first().evaluate((el) => document.activeElement === el));
  // Capture native popup requests without opening a modal OS menu on CI.
  const capture = await app.evaluateHandle(({ Menu }) => {
    const calls = [];
    const restore = Menu.getApplicationMenu().items.map(({ id, submenu }) => {
      const popup = submenu.popup;
      submenu.popup = ({ window, x, y, callback }) => {
        calls.push({ section: id, id: window.id, x, y });
        // Select the first visible command in the actual title bar View submenu.
        if (id === 'view') {
          const first = submenu.items.find((item) => item.visible);
          if (first?.id === 'search' && first.enabled) first.click({}, window, {});
        }
        callback();
      };
      return () => {
        submenu.popup = popup;
      };
    });
    return { calls, restore: () => restore.forEach((fn) => fn()) };
  });
  try {
    assert.equal(await page.evaluate(() => window.starter.Desktop.ShowMenu('file', -1, 12)), false);
    assert.equal(await page.evaluate(() => window.starter.Desktop.ShowMenu('help', 1, 1e9)), false);
    assert.equal(await page.evaluate(() => window.starter.Desktop.ShowMenu('quit', 1, 12)), false);
    const id = await window.evaluate((w) => w.id);
    const expected = [];
    for (const zoom of [1, 1.25]) {
      await window.evaluate((w, scale) => w.webContents.setZoomFactor(scale), zoom);
      for (const [i, name] of names.entries()) {
        const trigger = triggers.nth(i);
        const { left, bottom } = await trigger.evaluate((el) => el.getBoundingClientRect().toJSON());
        expected.push({
          section: name.toLowerCase(),
          id,
          x: Math.round(left * zoom),
          y: Math.round((bottom + 4) * zoom),
        });
        if (zoom === 1) await trigger.click();
        else await trigger.press(i % 2 ? 'ArrowDown' : 'Enter');
        await page.evaluate(() => window.starter.Desktop.Read());
        assert.deepEqual(await capture.evaluate((spy) => spy.calls), expected);
        if (name === 'View') {
          const search = page.getByRole('dialog', { name: 'Search' });
          await search.getByRole('combobox').waitFor();
          await page.keyboard.press('Escape');
          await search.waitFor({ state: 'hidden' });
        }
      }
    }
    // Simulate a product text field to verify that Edit preserves its selection.
    await page.locator('main').evaluate((main) => main.prepend(document.createElement('input')));
    const input = page.locator('main > input');
    await input.fill('general');
    await input.selectText();
    await nav.getByRole('button', { name: 'Edit' }).click();
    assert.ok(
      await input.evaluate(
        (el) =>
          document.activeElement === el &&
          el.selectionStart === 0 &&
          el.selectionEnd === el.value.length,
      ),
    );
    await input.evaluate((el) => el.remove());
  } finally {
    await capture.evaluate((spy) => {
      spy.restore();
    });
    await capture.dispose();
    await window.evaluate((w) => w.webContents.setZoomFactor(1));
  }
}

async function checkShortcuts(app, page, other, profile) {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const api = () => page.evaluate(() => window.starter.Desktop.Read());
  const defaults = (await api()).bindings;
  assert.equal(await page.evaluate(() => window.starter.Desktop.Change('bindings', '{}')), false);
  assert.equal(
    await page.evaluate(() => window.starter.Desktop.SetShortcut('constructor', 'Alt+F2')),
    'invalid',
  );
  assert.equal(await page.evaluate(() => window.starter.Desktop.SetShortcut('search', 'P')), 'invalid');
  await page.bringToFront();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('link', { name: 'Shortcuts' }).click();
  const button = (key) => page.locator('#shortcut-' + key);
  const record = async (key, combo) => {
    await button(key).click();
    await page.locator('#shortcut-' + key + '[aria-pressed=true]').waitFor();
    await page.keyboard.press(combo);
    await page.locator('#shortcut-' + key + '[aria-pressed=false]:enabled').waitFor();
  };
  await record('search', 'Escape');
  await record('search', 'p');
  await page
    .getByRole('alert')
    .filter({ hasText: /Use (Ctrl|⌘)/ })
    .waitFor();
  await record('search', mod + '+c');
  await page.getByText('Reserved by the app or system.').waitFor();
  await record('search', mod + '+n');
  await page.getByText('Already used by “New window”.').waitFor();
  assert.deepEqual((await api()).bindings, defaults);
  assert.equal(app.windows().length, 2);
  await record('search', mod + '+Shift+p');
  assert.equal(await searchMenu(app), 'CommandOrControl+Shift+P');
  await other.waitForFunction(
    async () => (await window.starter.Desktop.Read()).bindings.search === 'CommandOrControl+Shift+P',
  );
  assert.equal((await api()).bindings.search, 'CommandOrControl+Shift+P');
  const saved = JSON.parse(await readFile(join(profile, 'desktop.json'), 'utf8'));
  assert.deepEqual(saved.settings.bindings, (await api()).bindings);
  await page.reload();
  await page.getByRole('link', { name: 'Shortcuts' }).waitFor();
  await page.keyboard.press(mod + '+k');
  assert.equal(await page.getByRole('dialog').count(), 0);
  await page.keyboard.press(mod + '+Shift+p');
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await record('settings', mod + '+k');
  const accelerator = () =>
    app.evaluate(
      ({ Menu }) =>
        Menu.getApplicationMenu()
          .items.find((item) => item.label === 'File')
          .submenu.items.find((item) => item.label === 'Settings').accelerator,
    );
  assert.equal(await accelerator(), 'CommandOrControl+K');
  await page.getByRole('button', { name: 'Reset Search', exact: true }).click();
  await page.getByText('Already used by “Settings”.').waitFor();
  assert.equal((await api()).bindings.search, 'CommandOrControl+Shift+P');
  await page.getByRole('button', { name: 'Reset Settings', exact: true }).click();
  await page.locator('[aria-keyshortcuts="' + mod + '+,"]').waitFor();
  assert.equal(await accelerator(), defaults.settings);
  if (config.features.shortcut) {
    await record('global', mod + '+Shift+g');
    assert.equal((await api()).bindings.global, 'CommandOrControl+Shift+G');
    assert.equal((await api()).shortcut, false);
  }
  if (process.platform === 'win32') await checkCompactShortcuts(app, page);
  await page.getByRole('button', { name: 'Reset all', exact: true }).click();
  await other.waitForFunction(
    async () => (await window.starter.Desktop.Read()).bindings.search === 'CommandOrControl+K',
  );
  assert.equal(await searchMenu(app), defaults.search);
  assert.deepEqual((await api()).bindings, defaults);
  assert.equal(await page.getByRole('button', { name: 'Reset all', exact: true }).isDisabled(), true);
  await page.keyboard.press(mod + '+1');
  await page.getByRole('heading', { name: 'Desktop playground' }).waitFor();
}

async function checkCompactShortcuts(app, page) {
  const win = await app.browserWindow(page);
  const bounds = await win.evaluate((w) => w.getBounds());
  try {
    await win.evaluate((w) => {
      w.setContentSize(820, 590);
      w.webContents.setZoomFactor(1.25);
    });
    await page.evaluate(async () => {
      await window.starter.Desktop.SetShortcut('search', 'CommandOrControl+Alt+Shift+Space');
      await window.starter.Desktop.Change('language', 'es');
    });
    await page.getByRole('button', { name: 'Restablecer todo' }).waitFor();
    await page.getByRole('link', { name: 'Abrir actualizaciones · ' + pkg.version }).waitFor();
    await checkSettingsFooter(page);
    assert.deepEqual(await page.locator('.titlebar-nav [aria-haspopup]').allTextContents(), [
      'Archivo',
      'Editar',
      'Ver',
      'Ayuda',
    ]);
    const overflow = await page.evaluate(async () => {
      await document.fonts.ready;
      const panels = document.querySelectorAll(
        '.settings-scroll, .settings-page, .shortcut-control, .primary-sidebar footer button, .settings-sidebar footer a, .titlebar',
      );
      return [...panels].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className);
    });
    assert.deepEqual(overflow, []);
  } finally {
    await win.evaluate((w, bounds) => {
      w.webContents.setZoomFactor(1);
      w.setBounds(bounds);
    }, bounds);
    await page.evaluate(() => window.starter.Desktop.Change('language', 'en'));
  }
}
