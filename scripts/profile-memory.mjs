import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { _electron as electron } from 'playwright';
import { checkPowerCycle } from '../tests/desktop-lifecycle.mjs';
import { testPackage } from './desktop-package.mjs';

const visible = process.argv.includes('--visible');
const cycles = Number(process.argv.slice(2).find((arg) => arg !== '--visible') ?? 300);
if (!Number.isSafeInteger(cycles) || cycles < 1 || cycles > 2000)
  throw new Error('Choose 1–2000 cycles, e.g. npm run profile:memory -- 300');
const soakMinutes = Number(process.env.FORGE_SOAK_MINUTES ?? 0);
if (!Number.isSafeInteger(soakMinutes) || soakMinutes < 0 || (soakMinutes && !visible))
  throw new Error('FORGE_SOAK_MINUTES requires a non-negative integer and --visible');

const { executablePath } = testPackage();
const profile = await mkdtemp(join(tmpdir(), 'forge-memory-'));
const start = performance.now();
const samples = [];
const output = visible ? '.local/memory-visible.json' : '.local/memory-profile.json';
const lifecycle = { powerCycles: 0, trayRestores: 0 };
let app;

async function save(electronVersion) {
  const report = {
    platform: process.platform,
    arch: process.arch,
    electron: electronVersion,
    visible,
    cycles,
    soakMinutes,
    lifecycle,
    samples,
  };
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
}

async function sample(cycle, phase) {
  const stats = await app.evaluate(async ({ app, BrowserWindow, webContents }) => {
    const { heapUsed, external } = process.memoryUsage();
    const memory = await process.getProcessMemoryInfo();
    const mib = (bytes) => Math.round((bytes / 1048576) * 10) / 10;
    const processes = app.getAppMetrics();
    const workingSet = (type) =>
      mib(
        processes
          .filter((m) => m.type === type)
          .reduce((sum, m) => sum + m.memory.workingSetSize * 1024, 0),
      );
    return {
      windows: BrowserWindow.getAllWindows().length,
      contents: webContents.getAllWebContents().length,
      renderers: processes.filter((m) => m.type === 'Tab').length,
      rendererWorkingSetMiB: workingSet('Tab'),
      gpuProcessWorkingSetMiB: workingSet('GPU'),
      mainPrivateMiB: mib(memory.private * 1024),
      mainHeapMiB: mib(heapUsed),
      mainExternalMiB: mib(external),
    };
  });
  const seconds = Math.round((performance.now() - start) / 1000);
  samples.push({ cycle, phase, seconds, ...stats });
  console.log(
    phase,
    cycle,
    seconds + 's',
    stats.mainPrivateMiB + ' MiB private,',
    stats.mainHeapMiB + ' MiB heap,',
    stats.renderers + ' renderer(s)',
  );
}

try {
  app = await electron.launch({
    executablePath,
    chromiumSandbox: true,
    args: ['--user-data-dir=' + profile],
    timeout: 20000,
  });
  const first = await app.firstWindow({ timeout: 12000 });
  await first.locator('.titlebar').waitFor();
  const tray =
    soakMinutes > 0 && (await first.evaluate(() => window.starter.Desktop.Read().then((s) => s.tray)));
  if (tray) {
    assert.ok(await first.evaluate(() => window.starter.Desktop.Change('background', 'true')));
  }
  // Keep the real renderer lifecycle, but avoid repeatedly stealing desktop focus.
  const version = await app.evaluate(({ app, BrowserWindow }, show) => {
    if (show) return process.versions.electron;
    BrowserWindow.getAllWindows()[0].hide();
    app.on('browser-window-created', (_event, win) => {
      win.show = () => {};
    });
    return process.versions.electron;
  }, visible);
  await mkdir('.local', { recursive: true });
  await delay(1500);
  await sample(0, 'baseline');
  await save(version);
  const workloadStart = performance.now();
  const shortcut = process.platform === 'darwin' ? 'Meta+k' : 'Control+k';
  for (let cycle = 1; cycle <= cycles; cycle++) {
    const opened = app.waitForEvent('window', { timeout: 10000 });
    await first.evaluate(() => window.starter.Desktop.Perform('new'));
    const extra = await opened;
    extra.setDefaultTimeout(8000);
    await extra.locator('.titlebar').waitFor();
    await extra.keyboard.press(shortcut);
    await extra.locator('[cmdk-input]').waitFor();
    if (visible) {
      await extra.locator('[cmdk-input]').fill('language');
      await extra.getByRole('option', { name: /General/ }).waitFor();
      await extra.keyboard.press('Enter');
      await extra.locator('#theme').selectOption(cycle % 2 === 0 ? 'light' : 'dark');
      await first.locator(cycle % 2 === 0 ? 'html:not(.dark)' : 'html.dark').waitFor();
      await extra.getByRole('link', { name: 'Appearance' }).click();
      await extra.getByRole('heading', { name: 'Appearance', exact: true }).waitFor();
      await extra.getByRole('link', { name: 'General' }).click();
    } else {
      await extra.keyboard.press('Escape');
      await extra.locator('[cmdk-input]').waitFor({ state: 'detached' });
      await extra.evaluate(() => {
        location.hash = 'settings';
      });
    }
    await extra.locator('#theme').waitFor();
    await extra.close();
    if (cycle % 25 === 0 || cycle === cycles) {
      await delay(1500);
      await sample(cycle, 'checkpoint');
      if (soakMinutes) {
        // Alternate bursts of activity and quiet time in the same long-lived main process.
        if (tray) {
          const hidden = await app.evaluate(({ BrowserWindow }) => {
            const [window] = BrowserWindow.getAllWindows();
            window.close();
            return !window.isVisible();
          });
          assert.ok(hidden, 'Closing the last window should hide it in the tray');
        }
        const deadline = workloadStart + (soakMinutes * 60000 * cycle) / cycles;
        await delay(Math.max(0, deadline - performance.now()));
        if (tray) {
          const restored = await app.evaluate(({ app, BrowserWindow }) => {
            app.emit('activate');
            return BrowserWindow.getAllWindows()[0].isVisible();
          });
          assert.ok(restored, 'Activation should show the same window');
          lifecycle.trayRestores++;
        }
        await checkPowerCycle(app, first, profile);
        lifecycle.powerCycles++;
        await sample(cycle, 'resumed');
      }
      await save(version);
    }
  }
  await delay(visible ? 60000 : 20000);
  await sample(cycles, 'idle');
  await save(version);
  console.log('Saved ' + output);
  for (const row of samples) {
    assert.equal(row.windows, 1, 'Unexpected window count at cycle ' + row.cycle);
    assert.equal(row.contents, 1, 'Unexpected web contents count at cycle ' + row.cycle);
    assert.equal(row.renderers, 1, 'Unexpected renderer count at cycle ' + row.cycle);
  }
} finally {
  try {
    await app?.close();
  } finally {
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
