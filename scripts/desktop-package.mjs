import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import pkg from '../package.json' with { type: 'json' };

export function packagePaths(folder) {
  const name = pkg.productName;
  const dir = resolve(folder, name + '-' + process.platform + '-' + process.arch);
  const bin =
    process.platform === 'darwin'
      ? name + '.app/Contents/MacOS/' + name
      : process.platform === 'win32'
        ? name + '.exe'
        : pkg.name;
  return { dir, executablePath: join(dir, bin) };
}

export function testPackage() {
  const folder = process.env.FORGE_TEST_BUILD;
  if (!folder || !/^forge-desktop-[a-zA-Z0-9]{6}$/.test(folder))
    throw new Error('Run npm run test:desktop or npm run profile:memory.');
  return packagePaths(join(tmpdir(), folder));
}
