import { defaultBindings, readBindings } from './shortcuts';

export const workspaceScreens = ['overview', 'windows', 'native'] as const;
export const settingsScreens = ['settings', 'appearance', 'shortcuts', 'updates'] as const;
export const screens = [...workspaceScreens, ...settingsScreens] as const;
export type Screen = (typeof screens)[number];
export type SettingsScreen = (typeof settingsScreens)[number];
export function isSettingsScreen(page: Screen): page is SettingsScreen {
  return settingsScreens.some((key) => key === page);
}
export function displayLanguage(language: string, locale: string) {
  return language === 'es' || (language === 'system' && /^es(?:-|$)/i.test(locale)) ? 'es' : 'en';
}
export const defaults = {
  theme: 'system',
  bindings: defaultBindings,
  language: 'system',
  background: false,
  shortcut: false,
  automatic: false,
  channel: 'stable',
};
export type Settings = typeof defaults;
const choices: Record<string, string[]> = {
  theme: ['light', 'dark', 'system'],
  language: ['system', 'en', 'es'],
  channel: ['stable', 'beta'],
};
export function change(settings: Settings, key: string, value: unknown): Settings | undefined {
  if (!Object.hasOwn(defaults, key)) return;
  if (typeof defaults[key as keyof Settings] === 'boolean') {
    if (typeof value !== 'boolean') return;
  } else if (typeof value !== 'string' || !choices[key]?.includes(value)) return;
  return { ...settings, [key]: value };
}
export function readPreferences(data: unknown): Settings {
  let settings = { ...defaults };
  if (data && typeof data === 'object') {
    for (const [key, value] of Object.entries(data)) {
      if (key === 'bindings') settings.bindings = readBindings(value);
      else settings = change(settings, key, value) ?? settings;
    }
  }
  return settings;
}
export function isScreen(name: string): name is Screen {
  return screens.some((s) => s === name);
}
export function destination(value: string, scheme: string): Screen | undefined {
  const prefix = scheme + '://';
  if (!value.startsWith(prefix)) return;
  const page = value.slice(prefix.length).replace(/\/$/, '');
  if (isScreen(page)) return page;
}
export function feed(host: string, platform: string, arch: string, channel: string, msix: boolean) {
  if (!host || !['stable', 'beta'].includes(channel) || !['x64', 'arm64'].includes(arch)) return;
  if (platform !== 'darwin' && !(platform === 'win32' && msix)) return;
  try {
    const url = new URL(host);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return;
    return url.href.replace(/\/$/, '') + '/' + channel + '/' + platform + '-' + arch + '.json';
  } catch {
    return;
  }
}
