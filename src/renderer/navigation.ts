import {
  AppWindow,
  Blocks,
  CircleArrowUp,
  Keyboard,
  LayoutDashboard,
  Palette,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import { local as t } from '@/bridge';
import {
  type SettingsScreen,
  type Screen,
  workspaceScreens,
  settingsScreens,
} from '../shared/preferences';

type Destination = { label: string; icon: LucideIcon; keywords: string };
type Section = Destination & { description: string };

export function workspacePages() {
  const pages: Record<(typeof workspaceScreens)[number], Destination> = {
    overview: {
      label: t('Overview', 'Resumen'),
      icon: LayoutDashboard,
      keywords: t('home runtime versions', 'inicio entorno versiones'),
    },
    windows: {
      label: t('Windows', 'Ventanas'),
      icon: AppWindow,
      keywords: t('maximize restore quit', 'maximizar restaurar salir'),
    },
    native: {
      label: t('Native features', 'Funciones nativas'),
      icon: Blocks,
      keywords: t(
        'notifications files clipboard deep link',
        'notificaciones archivos portapapeles enlace profundo',
      ),
    },
  };
  return workspaceScreens.map((key) => ({ key, ...pages[key] }));
}

export function settingsPages(name: string) {
  const pages: Record<SettingsScreen, Section> = {
    settings: {
      label: t('General', 'General'),
      icon: SlidersHorizontal,
      description: t(`Make ${name} feel at home on your desktop.`, `Adapta ${name} a tu escritorio.`),
      keywords: t(
        'settings preferences appearance theme system default light dark language startup and window launch at login Windows sign-in keep running when the window closes in background close tray',
        'ajustes preferencias apariencia tema sistema claro oscuro idioma inicio y ventana abrir al iniciar sesión en Windows seguir activo al cerrar la ventana en segundo plano bandeja',
      ),
    },
    appearance: {
      label: t('Appearance', 'Apariencia'),
      icon: Palette,
      description: t(
        'Preview your workspace in light, dark or system mode.',
        'Prueba el modo claro, oscuro o del sistema.',
      ),
      keywords: t('theme system dark light live preview', 'tema sistema oscuro claro vista previa'),
    },
    shortcuts: {
      label: t('Shortcuts', 'Atajos'),
      icon: Keyboard,
      description: t(
        'Select a shortcut and press the new keys. Press Esc to cancel.',
        'Elige un atajo y pulsa la nueva combinación. Pulsa Esc para cancelar.',
      ),
      keywords: t(
        'keyboard change edit conflict reset defaults global shortcut show app navigation search sidebar new window overview',
        'teclado cambiar conflicto restablecer predeterminados atajo global mostrar aplicación navegación buscar barra lateral nueva ventana resumen',
      ),
    },
    updates: {
      label: t('Updates', 'Actualizaciones'),
      icon: CircleArrowUp,
      description: t(
        'Manage releases and automatic checks.',
        'Gestiona versiones y comprobaciones automáticas.',
      ),
      keywords: t(
        'version check for updates automatically release channel stable beta notes',
        'versión comprobar automáticamente canal de versiones estable beta notas',
      ),
    },
  };
  return settingsScreens.map((key) => ({ key, ...pages[key] }));
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
export function matches(query: string, text: string) {
  const haystack = normalize(text);
  return normalize(query)
    .trim()
    .split(/\s+/)
    .every((part) => haystack.includes(part));
}
export function matchingSettings(pages: ReturnType<typeof settingsPages>, query: string) {
  const exact = pages.find(({ label }) => normalize(label) === normalize(query.trim()));
  if (exact) return [exact];
  return pages.filter(({ label, keywords }) => matches(query, label + ' ' + keywords));
}
export function shortcutKeys(mac: boolean, binding: string) {
  return binding.replace('CommandOrControl', mac ? 'Meta' : 'Control');
}
export function pageLabel(page: Screen) {
  return workspacePages().find((item) => item.key === page)?.label ?? t('Settings', 'Ajustes');
}
