import { describe, expect, it } from 'vitest';
import {
  change,
  defaults,
  destination,
  displayLanguage,
  feed,
  readPreferences,
} from '../src/shared/preferences';

describe('preferences', () => {
  it('follows a supported system language and preserves explicit choices', () => {
    expect(readPreferences({}).language).toBe('system');
    expect(displayLanguage('system', 'es-MX')).toBe('es');
    expect(displayLanguage('system', 'fr-FR')).toBe('en');
    expect(displayLanguage('en', 'es-ES')).toBe('en');
    expect(displayLanguage('es', 'en-US')).toBe('es');
    expect(change(defaults, 'language', 'system')?.language).toBe('system');
  });
  it('keeps only validated fields and leaves the original snapshot intact', () => {
    const data = {
      theme: 'dark',
      shortcut: 'true',
      channel: 'nightly',
      accent: 'ocean',
      language: 'zz',
      background: true,
      unknown: 0,
    };
    expect(readPreferences(data)).toEqual({
      ...defaults,
      theme: 'dark',
      background: true,
    });
    expect(defaults.theme).toBe('system');
    expect(readPreferences(null)).toEqual(defaults);
  });
  it.each(['constructor', '__proto__', 'toString', 'updateBase', 'id'])(
    'rejects protected key %s',
    (key) => {
      expect(change(defaults, key, true)).toBeUndefined();
    },
  );
  it('validates types on both boolean and string options', () => {
    expect(change(defaults, 'shortcut', 'false')).toBeUndefined();
    expect(change(defaults, 'accent', 'forest')).toBeUndefined();
    expect(change(defaults, 'primaryColor', '#123456')).toBeUndefined();
    expect(change(defaults, 'secondaryColor', '#123456')).toBeUndefined();
    expect(change(defaults, 'theme', true)).toBeUndefined();
    expect(change(defaults, 'language', 'es')?.language).toBe('es');
  });
});
describe('deep links', () => {
  it.each(['windows', 'overview', 'settings', 'native', 'appearance', 'shortcuts', 'updates'])(
    'permits %s',
    (name) => {
      expect(destination('demo://' + name + '/', 'demo')).toBe(name);
    },
  );
  it.each([
    'https://settings',
    'demo://user@settings',
    'demo://settings?x=1',
    'demo://settings#fragment',
    'demo://settings//',
    'demo://quit',
    'demo://../windows',
    'demo://settings/other',
  ])('ignores %s', (value) => {
    expect(destination(value, 'demo')).toBeUndefined();
  });
});
describe('update feeds', () => {
  it('requires a supported installation and a product-owned HTTPS URL', () => {
    for (const host of [
      '',
      'http://example.com',
      'https://user@test.invalid',
      'https://site.test/?key=x',
      'file:///tmp',
    ])
      expect(feed(host, 'win32', 'x64', 'stable', true)).toBeUndefined();
    for (const host of ['win32', 'linux'])
      expect(feed('https://example.com', host, 'x64', 'stable', false)).toBeUndefined();
  });
  it('isolates channels and architectures', () => {
    expect(feed('https://example.com/feed', 'win32', 'x64', 'stable', true)).toBe(
      'https://example.com/feed/stable/win32-x64.json',
    );
    expect(feed('https://example.com/feed/', 'darwin', 'arm64', 'beta', false)).toBe(
      'https://example.com/feed/beta/darwin-arm64.json',
    );
    expect(feed('https://example.com', 'darwin', 'arm64', '../', false)).toBeUndefined();
  });
});
