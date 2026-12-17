import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import config from '../app.config.json' with { type: 'json' };
import pkg from '../package.json' with { type: 'json' };

const dir = await mkdtemp(join(tmpdir(), 'forge-dev-check-'));
const proc = spawn(
  process.execPath,
  [process.env.npm_execpath, 'start', '--', '--', '--user-data-dir=' + dir, '--remote-debugging-port=0'],
  {
    env: { ...process.env, FORGE_CHECK_STARTUP: '1', CI: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  },
);
const closed = once(proc, 'close');
let log = '';
for (const stream of [proc.stdout, proc.stderr]) {
  stream.on('data', (chunk) => {
    log = (log + chunk).slice(-4000);
  });
}

// The test's own ephemeral profile supplies the loopback port. A normal
// development launch has no debugging listener.
async function connect() {
  const deadline = Date.now() + 60000;
  while (proc.exitCode === null && Date.now() < deadline) {
    const value = await readFile(join(dir, 'DevToolsActivePort'), 'utf8').catch(() => '');
    const port = Number(value.split('\n')[0]);
    if (port) return chromium.connectOverCDP('http://127.0.0.1:' + port, { timeout: 8000 });
    await sleep(100);
  }
  throw new Error('Forge did not start an inspectable test window.');
}

let browser;
let page;
try {
  browser = await connect();
  const context = browser.contexts()[0];
  page = context.pages()[0] ?? (await context.waitForEvent('page', { timeout: 10000 }));
  page.setDefaultTimeout(12000);
  const heading = page.getByRole('heading', { name: 'Desktop playground' });
  // A cold Vite optimization can replace the initial document. Wait for the
  // entire shell in the current frame before interacting with its controls.
  const items = process.platform === 'darwin' ? [] : ['File', 'Edit', 'View', 'Help'];
  await page.waitForFunction(
    ({ name, items }) => {
      const buttons = document.querySelectorAll('.titlebar-nav [aria-haspopup="menu"]');
      return (
        document.readyState === 'complete' &&
        document.title === name &&
        document.querySelector('.titlebar > img:first-child')?.alt === name &&
        document.querySelector('#primary-sidebar .brand strong')?.textContent === name &&
        buttons.length === items.length &&
        items.every((label, i) => buttons[i].textContent === label)
      );
    },
    { name: pkg.productName, items },
  );
  await heading.waitFor();
  assert.equal(await page.evaluate(() => window.starter.Desktop.Read().then((s) => s.packaged)), false);
  const navigation = page.getByRole('navigation', { name: 'Application' });
  await navigation.getByRole('button', { name: 'Hide sidebar' }).click();
  await page.locator('#primary-sidebar').waitFor({ state: 'hidden' });
  await navigation.getByRole('button', { name: 'Show sidebar' }).click();
  await page.locator('#primary-sidebar').waitFor();
  if (process.platform === 'win32' && config.features.deepLinks) {
    await page.getByRole('link', { name: 'Native features' }).click();
    await page
      .getByText(config.scheme + '://settings · Register links in the standalone Windows app.')
      .waitFor();
    assert.equal(await page.getByRole('button', { name: 'Register', exact: true }).count(), 0);
  }
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('combobox', { name: 'Language' }).waitFor();
  await page.getByRole('link', { name: 'Appearance' }).click();
  const appearance = page.getByRole('heading', { name: 'Appearance' });
  await appearance.waitFor();

  // A renderer-initiated reload takes the same navigation path as Vite.
  // page.reload() would bypass Electron's will-navigate guard.
  const loaded = page.waitForEvent('load');
  await page.evaluate(() => location.reload());
  await loaded;
  await appearance.waitFor();
  await page.getByRole('link', { name: 'Overview' }).click();
  await heading.waitFor();
  console.log('Forge rendered the desktop, navigated and survived a renderer reload.');
} catch (error) {
  console.error(
    log
      .split('\n')
      .filter((line) => !line.includes('DevTools listening'))
      .slice(-14)
      .join('\n'),
  );
  throw error;
} finally {
  if (page && !page.isClosed()) {
    await page.evaluate(() => window.starter?.Desktop.Perform('quit')).catch(() => {});
  }
  await browser?.close();
  const [code] = await closed;
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  if (code !== 0) process.exitCode = 1;
}
