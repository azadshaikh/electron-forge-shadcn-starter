import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FuseState, FuseV1Options, getCurrentFuseWire } from '@electron/fuses';
import { packagePaths } from './desktop-package.mjs';

// prepreview runs the same production package command used for distribution.
const { executablePath } = packagePaths('out');
const fuses = await getCurrentFuseWire(executablePath);
if (
  fuses[FuseV1Options.EnableNodeCliInspectArguments] !== FuseState.DISABLE ||
  fuses[FuseV1Options.RunAsNode] !== FuseState.DISABLE ||
  fuses[FuseV1Options.OnlyLoadAppFromAsar] !== FuseState.ENABLE
)
  throw new Error('Unexpected package fuses. Rebuild with npm run package.');

const profile = await mkdtemp(join(tmpdir(), 'forge-preview-'));
try {
  console.log('Launching the production package with a temporary profile. Quit the app to finish.');
  const child = spawn(executablePath, ['--user-data-dir=' + profile], { stdio: 'inherit' });
  const [code] = await once(child, 'exit');
  process.exitCode = code ?? 1;
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
