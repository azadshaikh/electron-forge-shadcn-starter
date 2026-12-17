import { afterEach, beforeEach, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

let root: string;
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const json = (file: string) => JSON.parse(read(file));
const write = (file: string, value: string) => writeFileSync(join(root, file), value);
const command = (...args: string[]) =>
  spawnSync(process.execPath, [resolve('scripts/setup.mjs'), ...args], { cwd: root, encoding: 'utf8' });
const run = (...args: string[]) => {
  const result = command(...args);
  expect(result.status, result.stderr).toBe(0);
  return result.stdout;
};
const source = 'a'.repeat(40);
const config = {
  id: 'org.example.existing',
  scheme: 'existing',
  repository: 'example/existing',
  profileName: '',
  primaryColor: '#c8430b',
  secondaryColor: '#f1f2f4',
  updateBase: 'https://example.org/updates',
  starterRevision: source,
  features: { tray: false },
};
const pkg = {
  productName: 'Example App',
  name: 'example-app',
  version: '3.2.1',
  author: { name: 'Example' },
  description: 'Custom description',
  repository: { url: 'https://github.com/example/existing.git' },
};
const logo =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="blue"/></svg>';
const inputs = ['package.json', 'package-lock.json', 'app.config.json', 'index.html', 'assets/mark.svg'];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'forge-branding-test-'));
  mkdirSync(join(root, 'assets'));
  const { name, version } = pkg;
  write('package.json', JSON.stringify(pkg, null, 2) + '\n');
  write(
    'package-lock.json',
    JSON.stringify({ name, version, packages: { '': { name, version } } }, null, 2) + '\n',
  );
  write('app.config.json', JSON.stringify(config, null, 2) + '\n');
  write('index.html', '<title>Example App</title>');
  write('assets/mark.svg', logo);
  write('other.svg', logo.replace('blue', 'red'));
});
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 4 }));

it('previews a rebrand and rejects unsafe changes without touching the checkout', () => {
  const before = inputs.map(read);
  expect(run('--rebrand', '--logo', 'other.svg', '--name', 'New Name', '--dry-run')).toContain(
    'Would update assets/mark.svg',
  );
  expect(command('--rebrand', '--id', 'org.example.bad').status).not.toBe(0);
  expect(command('--rebrand', '--scheme', 'https').stderr).toContain('--scheme');
  expect(command('--rebrand', '--scheme', 'custom://settings').status).not.toBe(0);
  expect(command('--rebrand', '--accent', 'not-a-color').status).not.toBe(0);
  write('wide.svg', logo.replace('64 64', '72 64'));
  expect(command('--rebrand', '--name', 'New Name', '--logo', 'wide.svg').stderr).toContain('square');
  expect(inputs.map(read)).toEqual(before);
  expect(existsSync(join(root, 'assets/generated'))).toBe(false);
}, 15000);

it('previews and updates name-based schemes while preserving a custom scheme', () => {
  write('app.config.json', JSON.stringify({ ...config, scheme: 'exampleapp' }));
  const preview = run('--rebrand', '--name', 'North Studio', '--dry-run');
  expect(preview).toContain('exampleapp://settings → northstudio://settings');
  expect(json('app.config.json').scheme).toBe('exampleapp');
  run('--rebrand', '--name', 'North Studio');
  expect(json('app.config.json')).toEqual({
    ...config,
    profileName: pkg.productName,
    scheme: 'northstudio',
  });
  run('--rebrand', '--name', 'North-West 2');
  expect(json('app.config.json').scheme).toBe('northwest2');
  run('--rebrand', '--scheme', 'north-client');
  run('--rebrand', '--name', 'West Studio');
  expect(json('app.config.json')).toEqual({
    ...config,
    profileName: pkg.productName,
    scheme: 'north-client',
  });
  run('--check');
}, 15000);

it('repairs a previous name-based scheme and refuses invalid derived schemes before writing', () => {
  const prior = { ...config, profileName: 'Old Studio', scheme: 'oldstudio' };
  write('app.config.json', JSON.stringify(prior));
  const before = inputs.map(read);
  expect(command('--rebrand', '--name', '42 Studio').stderr).toContain('--scheme');
  expect(inputs.map(read)).toEqual(before);
  run('--rebrand', '--name', pkg.productName);
  expect(json('app.config.json')).toEqual({ ...prior, scheme: 'exampleapp' });
  run('--rebrand', '--name', '42 Studio', '--scheme', 'studio42');
  expect(json('app.config.json')).toEqual({ ...prior, scheme: 'studio42' });
}, 10000);

it('starts a new product at 0.1.0 and derives a scheme when setup omits --scheme', () => {
  run(
    '--name',
    'North Studio',
    '--id',
    'dev.example.north',
    '--repo',
    'example/north',
    '--author',
    'Example',
  );
  expect(json('app.config.json').scheme).toBe('northstudio');
  expect(json('package.json').version).toBe('0.1.0');
  expect(json('package-lock.json').version).toBe('0.1.0');
  expect(json('package-lock.json').packages[''].version).toBe('0.1.0');
}, 10000);

it('keeps the original profile, package identity and updates across successive renames', () => {
  run('--rebrand', '--name', 'New Name', '--accent', 'ocean');
  const before = json('assets/generated/icons.json').windowsIcon;
  run('--rebrand', '--name', 'Another Name', '--logo', 'other.svg');
  expect(json('package.json')).toEqual({ ...pkg, productName: 'Another Name' });
  expect(json('app.config.json')).toEqual({
    ...config,
    primaryColor: '#1666bd',
    profileName: pkg.productName,
  });
  expect(read('index.html')).toContain('<title>Another Name</title>');
  const icon = json('assets/generated/icons.json').windowsIcon;
  expect(icon).not.toBe(before);
  const bytes = readFileSync(join(root, 'assets/generated', icon));
  expect(bytes.equals(readFileSync(join(root, 'assets/generated/icon.ico')))).toBe(true);
  const sizes = Array.from({ length: bytes.readUInt16LE(4) }, (_, i) => bytes[6 + i * 16] || 256);
  expect(sizes).toEqual(expect.arrayContaining([16, 20, 24, 32, 40, 48, 256]));
  run('--check');
  write('assets/mark.svg', logo);
  expect(command('--check').stderr).toContain('Stale or missing icons');
}, 15000);

it('initializes a new identity and resets the inherited feed', () => {
  run(
    '--name',
    'North Studio',
    '--id',
    'dev.example.north',
    '--scheme',
    'northstudio',
    '--repo',
    'example/north',
    '--author',
    'Example',
    '--source',
    source,
    '--accent',
    'forest',
    '--secondary',
    '#00aabb',
    '--logo',
    'other.svg',
  );
  expect(json('package-lock.json').packages[''].name).toBe('north-studio');
  expect(json('app.config.json')).toMatchObject({
    id: 'dev.example.north',
    scheme: 'northstudio',
    primaryColor: '#12715a',
    secondaryColor: '#00aabb',
    profileName: '',
    updateBase: '',
    starterRevision: source,
  });
  expect(read('assets/mark.svg')).toBe(read('other.svg'));
  run('--check');
}, 10000);

it('previews, validates and applies both brand colors independently', () => {
  const before = inputs.map(read);
  const args = ['--rebrand', '--primary', '#FF7733', '--secondary', '#132435'];
  expect(run(...args, '--dry-run')).toContain('Primary #FF7733 · Secondary #132435');
  expect(command('--rebrand', '--primary', 'orange').stderr).toContain('primaryColor');
  expect(command('--rebrand', '--secondary', '#abc;').stderr).toContain('secondaryColor');
  expect(command(...args, '--accent', 'ember').status).not.toBe(0);
  expect(inputs.map(read)).toEqual(before);
  run(...args);
  run('--rebrand', '--secondary', '#aabbcc');
  expect(json('app.config.json')).toEqual({
    ...config,
    primaryColor: '#FF7733',
    secondaryColor: '#aabbcc',
  });
  expect(json('package.json')).toEqual(pkg);
  run('--check');
  write('app.config.json', JSON.stringify({ ...config, primaryColor: null }));
  expect(command('--check').stderr).toContain('primaryColor');
}, 15000);

it('converts an older branding preset without changing the product identity', () => {
  write(
    'app.config.json',
    JSON.stringify({
      ...config,
      defaultAccent: 'ocean',
      primaryColor: undefined,
      secondaryColor: undefined,
    }),
  );
  run('--rebrand', '--secondary', '#112233');
  expect(json('app.config.json')).toEqual({
    ...config,
    primaryColor: '#1666bd',
    secondaryColor: '#112233',
  });
}, 10000);
