// Keep one canonical Electron accelerator per action, independent of the host platform.
export const defaultBindings = {
  search: 'CommandOrControl+K',
  settings: 'CommandOrControl+,',
  sidebar: 'CommandOrControl+B',
  overview: 'CommandOrControl+1',
  newWindow: 'CommandOrControl+N',
  global: 'CommandOrControl+Shift+Space',
};
export type Bindings = typeof defaultBindings;
export type Shortcut = keyof Bindings;
export const shortcutNames = Object.keys(defaultBindings) as Shortcut[];
export function isShortcut(name: string): name is Shortcut {
  return Object.hasOwn(defaultBindings, name);
}

// Protect standard editing, window, zoom, reload and developer commands.
const reserved = new Set([
  ...[
    'A',
    'C',
    'V',
    'X',
    'Z',
    'Y',
    'Q',
    'W',
    'M',
    'R',
    'H',
    '0',
    '=',
    '-',
    'Space',
    'Shift+Z',
    'Shift+V',
    'Shift+W',
    'Shift+R',
    'Shift+I',
    'Shift+J',
    'Shift+C',
    'Shift+=',
    'Shift+-',
    'Alt+I',
    'Alt+H',
    'Alt+M',
    'Alt+F',
  ].map((key) => 'CommandOrControl+' + key),
  'Alt+F4',
  'Alt+Space',
  'Alt+Shift+F4',
]);
const accelerator =
  /^(?:CommandOrControl\+(?:Alt\+)?|Alt\+)(?:Shift\+)?(?:[A-Z0-9,./;='-]|Space|F(?:[1-9]|1[0-2]))$/;

export function bindingIssue(bindings: Bindings, name: Shortcut, value: string) {
  if (!accelerator.test(value)) return 'invalid';
  if (reserved.has(value)) return 'reserved';
  return shortcutNames.find((other) => other !== name && bindings[other] === value);
}

export function readBindings(raw: unknown): Bindings {
  if (!raw || typeof raw !== 'object') return defaultBindings;
  const bindings = { ...defaultBindings };
  for (const name of shortcutNames) {
    if (!Object.hasOwn(raw, name)) continue;
    const value: unknown = Reflect.get(raw, name);
    if (typeof value !== 'string') return defaultBindings;
    bindings[name] = value;
  }
  // Validate the final map together so swapped assignments survive a restart.
  return shortcutNames.some((name) => bindingIssue(bindings, name, bindings[name]))
    ? defaultBindings
    : bindings;
}

const punctuation: Record<string, string> = {
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  Minus: '-',
  Equal: '=',
};

type KeyInput = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>;
export function acceleratorFor(event: KeyInput, mac: boolean) {
  const mod = mac ? event.metaKey : event.ctrlKey;
  if ((mac ? event.ctrlKey : event.metaKey) || (!mod && !event.altKey)) return;
  const key = punctuation[event.code] ?? event.code.replace(/^(Key|Digit)/, '');
  const value =
    (mod ? 'CommandOrControl+' : '') +
    (event.altKey ? 'Alt+' : '') +
    (event.shiftKey ? 'Shift+' : '') +
    key;
  return accelerator.test(value) ? value : undefined;
}
