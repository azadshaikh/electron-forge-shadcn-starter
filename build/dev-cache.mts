import { lstat, lutimes, open, readdir, readFile, realpath, rm, unlink } from 'node:fs/promises';
import { join, relative } from 'node:path';

export const runtimeMarker = '.forge-dev-runtime';
const week = 7 * 24 * 60 * 60 * 1000;

// Only the Windows dev plugin creates these copies. Never follow a redirected
// cache or delete an unmarked directory, including a build still in progress.
export async function maintainDevCache(cache: string, current: string) {
  if (relative(cache, await realpath(cache))) return;
  const now = new Date();
  for (const entry of await readdir(cache, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^[a-f0-9]{16}$/.test(entry.name)) continue;
    const folder = join(cache, entry.name);
    const marker = join(folder, runtimeMarker);
    try {
      const info = await lstat(marker);
      if (!info.isFile() || info.size !== 16) continue;
      if (entry.name === current) {
        await lutimes(marker, now, now);
        continue;
      }
      if (now.getTime() - info.mtimeMs < week) continue;
      if ((await readFile(marker, 'utf8')) !== entry.name || relative(folder, await realpath(folder)))
        continue;

      const exe = join(folder, 'electron.exe');
      if (!(await lstat(exe)).isFile()) continue;
      // Windows denies write access to a running executable. Probe without
      // writing and remove the executable first, before touching its resources.
      const handle = await open(exe, 'r+');
      await handle.close();
      await unlink(exe);
      await rm(folder, { recursive: true });
    } catch {
      // Missing markers, locked files and concurrent starts are safe to skip.
    }
  }
}
