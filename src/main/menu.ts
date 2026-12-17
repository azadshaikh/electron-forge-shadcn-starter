import { app, Menu, type MenuItemConstructorOptions } from 'electron';
import { displayLanguage, type Screen, type Settings } from '../shared/preferences';
import { allowDevTools } from './content';

export function menus(
  open: () => void,
  go: (screen: Screen | 'search') => void,
  { bindings, language }: Pick<Settings, 'bindings' | 'language'>,
) {
  const mac = process.platform === 'darwin';
  const spanish = displayLanguage(language, app.getLocale()) === 'es';
  const items: MenuItemConstructorOptions[] = [
    {
      id: 'file',
      label: spanish ? 'Archivo' : 'File',
      submenu: [
        {
          label: spanish ? 'Nueva ventana' : 'New Window',
          accelerator: bindings.newWindow,
          click: open,
        },
        {
          label: spanish ? 'Ajustes' : 'Settings',
          accelerator: bindings.settings,
          click: () => go('settings'),
        },
        { type: 'separator' },
        { role: 'close' },
        ...(!mac ? [{ role: 'quit' as const }] : []),
      ],
    },
    { id: 'edit', role: 'editMenu', label: spanish ? 'Editar' : 'Edit' },
    {
      id: 'view',
      label: spanish ? 'Ver' : 'View',
      submenu: [
        {
          id: 'search',
          label: spanish ? 'Buscar…' : 'Search…',
          accelerator: bindings.search,
          // Display the binding here. The renderer handles it, including toggling
          // the palette and capturing a new binding in the shortcut editor.
          registerAccelerator: false,
          click: () => go('search'),
        },
        { type: 'separator' },
        {
          label: spanish ? 'Resumen' : 'Overview',
          accelerator: bindings.overview,
          click: () => go('overview'),
        },
        { label: spanish ? 'Apariencia' : 'Appearance', click: () => go('appearance') },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { role: 'togglefullscreen' },
        ...(!mac ? [{ role: 'windowMenu' as const }] : []),
        ...(allowDevTools ? [{ role: 'toggleDevTools' as const }] : []),
      ],
    },
    ...(mac ? [{ role: 'windowMenu' as const }] : []),
    {
      id: 'help',
      label: spanish ? 'Ayuda' : 'Help',
      submenu: [
        { label: spanish ? 'Actualizaciones' : 'Updates', click: () => go('updates') },
        { role: 'about' },
      ],
    },
  ];
  if (mac) items.unshift({ role: 'appMenu' });
  const menu = Menu.buildFromTemplate(items);
  Menu.setApplicationMenu(menu);
  return menu;
}
