import { it, expect, vi } from 'vitest';
import { settingsPages, matchingSettings, shortcutKeys } from '@/navigation';
import { settingsScreens } from '../src/shared/preferences';

const locale = vi.hoisted(() => ({ spanish: false }));
vi.mock('@/bridge', () => ({ local: (en: string, es: string) => (locale.spanish ? es : en) }));

function filter(query: string) {
  return matchingSettings(settingsPages('Sample'), query).map((page) => page.key);
}
it('indexes pages and controls, matches every word and excludes product and preference values', () => {
  expect(filter('  ')).toEqual([...settingsScreens]);
  expect(filter('settings')).toEqual(['settings']);
  expect(filter('  APPEARANCE ')).toEqual(['appearance']);
  expect(filter('window   LAUNCH')).toEqual(['settings']);
  expect(filter('shortcut global')).toEqual(['shortcuts']);
  expect(filter('accent')).toEqual([]);
  expect(filter('live preview')).toEqual(['appearance']);
  expect(filter('reset shortcuts')).toEqual(['shortcuts']);
  expect(filter('beta release')).toEqual(['updates']);
  expect(filter('launch channel')).toEqual([]);
  expect(filter('Sample')).toEqual([]);
});
it('matches localized labels with or without diacritics', () => {
  locale.spanish = true;
  try {
    expect(filter('iniciar sesion')).toEqual(['settings']);
    expect(filter('versión')).toEqual(['updates']);
    expect(filter('ATAJO')).toEqual(['shortcuts']);
  } finally {
    locale.spanish = false;
  }
});
it('uses the platform modifier in accessible shortcuts', () => {
  expect(shortcutKeys(true, 'CommandOrControl+K')).toBe('Meta+K');
  expect(shortcutKeys(true, 'Alt+Shift+P')).toBe('Alt+Shift+P');
  expect(shortcutKeys(false, 'CommandOrControl+,')).toBe('Control+,');
});
