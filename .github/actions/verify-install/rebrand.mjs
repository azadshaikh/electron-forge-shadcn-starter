import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// This fixture deliberately changes the checkout for the following build steps.
const { GITHUB_EVENT_NAME, GITHUB_SHA, RUNNER_ENVIRONMENT, RUNNER_TEMP } = process.env;
assert.equal(RUNNER_ENVIRONMENT, 'github-hosted');
assert.equal(GITHUB_EVENT_NAME, 'workflow_dispatch');
assert.equal(execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }), '');

const logo = join(RUNNER_TEMP, 'notes.svg');
writeFileSync(
  logo,
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">' +
    '<rect x="4" y="4" width="120" height="120" rx="28" fill="#5146c7"/>' +
    '<path fill="white" d="M32 30h64v12H32zm0 28h64v12H32zm0 28h42v12H32z"/></svg>',
);

function apply(...args) {
  const run = (...extra) =>
    execFileSync(process.execPath, ['scripts/setup.mjs', ...args, ...extra], { stdio: 'inherit' });
  const diff = () => execFileSync('git', ['diff', '--binary']);
  const before = diff();
  run('--dry-run');
  assert.deepEqual(diff(), before, 'Preview changed tracked files');
  run();
}

const json = (name) => JSON.parse(readFileSync(name, 'utf8'));
apply(
  '--name',
  'Harbor Ledger',
  '--id',
  'dev.example.harborledger',
  '--repo',
  'example/harbor-ledger',
  '--author',
  'Example',
  '--source',
  GITHUB_SHA,
);
assert.equal(json('app.config.json').scheme, 'harborledger');
const oldIcon = readFileSync('assets/generated/icon.png');
apply(
  '--rebrand',
  '--name',
  'Harbor Notes',
  '--logo',
  logo,
  '--primary',
  '#5146c7',
  '--secondary',
  '#ebedff',
);
const pkg = json('package.json');
const config = json('app.config.json');
assert.equal(pkg.name, 'harbor-ledger');
assert.equal(pkg.productName, 'Harbor Notes');
assert.equal(pkg.version, '0.1.0', 'New products start their own version history');
assert.equal(config.id, 'dev.example.harborledger');
assert.equal(config.profileName, 'Harbor Ledger');
assert.equal(config.scheme, 'harbornotes');
assert.equal(config.starterRevision, GITHUB_SHA);
assert.equal(config.repository, 'example/harbor-ledger');
assert.equal(config.updateBase, '');
assert.equal(config.primaryColor, '#5146c7');
assert.equal(config.secondaryColor, '#ebedff');
assert.notDeepEqual(readFileSync('assets/generated/icon.png'), oldIcon);
console.log('Verified product setup, preview, rename, identifier, scheme, profile and artwork.');
