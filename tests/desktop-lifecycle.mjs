import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import config from '../app.config.json' with { type: 'json' };

const hosted =
  process.env.GITHUB_ACTIONS === 'true' && process.env.RUNNER_ENVIRONMENT === 'github-hosted';
const exec = promisify(execFile);

export async function checkPowerCycle(app, page, profile) {
  // Deliver Electron events without suspending a shared computer or runner.
  assert.ok(await app.evaluate(({ powerMonitor }) => powerMonitor.emit('suspend')));
  const saved = JSON.parse(await readFile(join(profile, 'desktop.json'), 'utf8'));
  assert.ok(saved.bounds.width > 0);
  await page.evaluate(() => {
    window.resumeCheck = false;
    const unsubscribe = window.starter.Desktop.onChanged((state) => {
      unsubscribe();
      window.resumeCheck = state.windows === 1;
    });
  });
  assert.ok(await app.evaluate(({ powerMonitor }) => powerMonitor.emit('resume')));
  await page.waitForFunction(() => window.resumeCheck === true);
}

export async function checkLifecycle(app, page, profile, t) {
  await checkPowerCycle(app, page, profile);
  t.diagnostic(
    'Simulated power events: suspend saved window bounds, resume refreshed the active window.',
  );

  const options = await page.evaluate(() => window.starter.Desktop.Read());
  if (options.canLaunch) {
    // Never change login items on the developer's computer.
    const real = hosted && process.platform === 'win32';
    const restore = real
      ? null
      : await app.evaluateHandle(({ app }) => {
          const set = app.setLoginItemSettings;
          const get = app.getLoginItemSettings;
          let openAtLogin = false;
          app.setLoginItemSettings = (value) => {
            openAtLogin = value.openAtLogin;
          };
          app.getLoginItemSettings = () => ({ openAtLogin });
          return () => {
            app.setLoginItemSettings = set;
            app.getLoginItemSettings = get;
          };
        });
    try {
      const launch = (enabled) =>
        page.evaluate((v) => window.starter.Desktop.Change('launch', String(v)), enabled);
      assert.equal(await launch(true), true);
      assert.equal((await page.evaluate(() => window.starter.Desktop.Read())).launch, true);
      assert.equal(await launch(false), true);
      t.diagnostic(
        real
          ? 'Hosted Windows login item enabled and removed.'
          : 'Simulated login item preference round trip.',
      );
    } finally {
      if (restore) {
        await restore.evaluate((fn) => fn());
        await restore.dispose();
      } else
        await page.evaluate((v) => window.starter.Desktop.Change('launch', String(v)), options.launch);
    }
  } else {
    assert.equal(await page.evaluate(() => window.starter.Desktop.Change('launch', 'true')), false);
  }

  // Even constructing a Notification can register the temporary executable
  // as the Windows Start Menu target. Keep that entire path off developer PCs.
  if (hosted && config.features.notifications) {
    const native = process.platform === 'linux';
    // A private D-Bus session has its own real notification daemon. Other
    // hosts exercise click routing without posting a system notification.
    const restore = native
      ? null
      : await app.evaluateHandle(({ Notification }) => {
          const supported = Notification.isSupported;
          const show = Notification.prototype.show;
          Notification.isSupported = () => true;
          Notification.prototype.show = function () {
            this.emit('click');
          };
          return () => {
            Notification.isSupported = supported;
            Notification.prototype.show = show;
          };
        });
    try {
      assert.equal(await page.evaluate(() => window.starter.Desktop.Perform('notify')), 'ok');
      if (native) {
        for (let attempt = 0; attempt < 40; attempt++) {
          if (Number((await exec('dunstctl', ['count', 'displayed'])).stdout.trim()) > 0) break;
          await delay(100);
        }
        assert.ok(Number((await exec('dunstctl', ['count', 'displayed'])).stdout.trim()) > 0);
        await exec('dunstctl', ['action']);
      }
      await page.getByRole('heading', { name: 'Native features', exact: true }).waitFor();
      await page.getByRole('link', { name: 'Overview', exact: true }).click();
      t.diagnostic(
        native
          ? 'D-Bus notification displayed and activated.'
          : 'Simulated notification click routed to Native features.',
      );
    } finally {
      if (restore) {
        await restore.evaluate((fn) => fn());
        await restore.dispose();
      }
    }
  }
  if (hosted && process.platform === 'darwin' && !config.updateBase && config.features.updates) {
    await checkMacUpdater(app, t);
  }
}

// Exercise Squirrel.Mac against a loopback fixture. The server never supplies
// an installable payload or credentials. No production feed is contacted.
async function checkMacUpdater(app, t) {
  const requests = [];
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0];
    requests.push(path);
    if (path.endsWith('.zip')) {
      res.writeHead(503).end();
      return;
    }
    const version = path === '/stale.json' ? '0.0.0' : '65534.0.0';
    const url = 'http://127.0.0.1:' + server.address().port + '/unavailable.zip';
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(
      JSON.stringify({
        currentRelease: version,
        releases: [
          {
            version,
            updateTo: {
              version,
              url,
              name: version,
              notes: 'Fixture',
              pub_date: '2025-01-01T00:00:00Z',
            },
          },
        ],
      }),
    );
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const check = (path) =>
      app.evaluate(
        ({ autoUpdater }, url) =>
          new Promise((resolve) => {
            const events = ['update-not-available', 'update-downloaded', 'error'];
            const listeners = events.map((event) => [event, () => finish(event)]);
            const timeout = setTimeout(() => finish('timeout'), 12000);
            function finish(result) {
              clearTimeout(timeout);
              for (const [event, fn] of listeners) autoUpdater.off(event, fn);
              resolve(result);
            }
            for (const [event, fn] of listeners) autoUpdater.on(event, fn);
            autoUpdater.setFeedURL({ url, serverType: 'json' });
            autoUpdater.checkForUpdates();
          }),
        'http://127.0.0.1:' + server.address().port + path,
      );
    assert.equal(await check('/stale.json'), 'update-not-available');
    assert.deepEqual(requests, ['/stale.json']);
    assert.equal(await check('/new.json'), 'error');
    assert.ok(
      requests.includes('/unavailable.zip'),
      'The native updater must attempt the failed payload.',
    );
    assert.equal(await check('/stale.json'), 'update-not-available');
    t.diagnostic('Squirrel.Mac declined the older feed, handled a 503 payload and checked again.');
  } finally {
    server.close();
  }
}
