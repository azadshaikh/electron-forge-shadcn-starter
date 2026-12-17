import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const folder = await mkdtemp(join(tmpdir(), 'forge-desktop-'));
const env = { ...process.env, FORGE_TEST_BUILD: basename(folder) };

function run(args) {
  const result = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

try {
  const task =
    process.argv[2] === '--memory'
      ? ['scripts/profile-memory.mjs', ...process.argv.slice(3)]
      : ['--test', 'tests/desktop.test.mjs'];
  process.exitCode = run([process.env.npm_execpath, 'run', 'package']) || run(task);
} finally {
  await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
