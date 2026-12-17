import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

const fromRoot = createRequire(resolve('package.json'));

// Exercise the real dependency resolution on each maker's host. On other hosts
// exercise the same local adapter without requiring a foreign native package.
function loadAdapter(owner: string, dependency: string, adapter: string, installed: boolean) {
  const local = fromRoot('./build/compat/' + adapter);
  if (installed) {
    const fromMaker = createRequire(fromRoot.resolve(owner));
    expect(fromMaker(dependency)).toBe(local);
    if (owner === 'electron-installer-common') {
      expect(typeof fromMaker('@electron/asar').extractFile).toBe('function');
    }
  }
  return promisify(local);
}

it('supports both file matching calls used by the Linux installers', async () => {
  const glob = loadAdapter(
    'electron-installer-common',
    'glob',
    'file-glob',
    process.platform === 'linux',
  );
  const pattern = resolve('docs', '*.md').replaceAll('\\', '/');
  expect(await glob(pattern)).toContain(resolve('docs', 'prd.md'));
  expect(await glob('*.md', { cwd: 'docs' })).toContain('prd.md');
});

it('reads a background image using the callback expected by appdmg', async () => {
  const sizeOf = loadAdapter('appdmg', 'image-size', 'image-dimensions', process.platform === 'darwin');
  expect(await sizeOf(resolve('docs/images/overview.png'))).toMatchObject({
    width: expect.any(Number),
    height: expect.any(Number),
    type: 'png',
  });
  await expect(sizeOf(resolve('docs/images/nonexistent.png'))).rejects.toThrow();
});
