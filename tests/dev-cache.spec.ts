import {
  mkdtemp,
  mkdir,
  readdir,
  realpath,
  rm,
  stat,
  symlink,
  utimes,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { maintainDevCache, runtimeMarker } from '../build/dev-cache.mts';

let root: string;
let cache: string;
const current = 'a'.repeat(16);
const old = 'b'.repeat(16);
const stale = new Date(Date.now() - 8 * 86400000);

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'forge-cache-test-')));
  cache = join(root, 'forge-win32');
  await mkdir(cache);
});
afterEach(async () => rm(root, { recursive: true, force: true }));

async function runtime(key: string, marker = key) {
  const dir = join(cache, key);
  await mkdir(dir);
  await writeFile(join(dir, 'electron.exe'), 'fixture');
  if (marker) {
    const file = join(dir, runtimeMarker);
    await writeFile(file, marker);
    await utimes(file, stale, stale);
  }
  return dir;
}

it('expires only marked obsolete copies and refreshes the last use of the current runtime', async () => {
  const active = await runtime(current);
  await runtime(old);
  const recent = await runtime('c'.repeat(16));
  await utimes(join(recent, runtimeMarker), new Date(), new Date());
  await runtime('d'.repeat(16), '');
  await runtime('e'.repeat(16), old);
  await runtime('build-1234567890ab');
  const before = await readdir(cache);
  await maintainDevCache(cache, current);
  expect(await readdir(cache)).toEqual(before.filter((name) => name !== old));
  expect((await stat(join(active, runtimeMarker))).mtimeMs).toBeGreaterThan(stale.getTime());
});

it('leaves redirected caches and linked runtime directories alone', async () => {
  const dir = await runtime(old);
  const alias = join(root, 'redirect');
  await symlink(cache, alias, 'junction');
  await maintainDevCache(alias, current);
  const link = join(cache, 'c'.repeat(16));
  await symlink(dir, link, 'junction');
  await maintainDevCache(cache, old);
  expect((await stat(join(link, 'electron.exe'))).isFile()).toBe(true);
});
