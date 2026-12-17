import { useState } from 'react';
import { PanelLeft, Settings } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { local as t, showMenu, type DesktopState } from '@/bridge';
import { shortcutKeys, workspacePages } from '@/navigation';
import { isSettingsScreen, type Screen } from '../../shared/preferences';
import mark from '../../../assets/mark.svg';

export function Keys({ mac, value }: { mac: boolean; value: string }) {
  const keys = value
    .replace('CommandOrControl', mac ? '⌘' : 'Ctrl')
    .replace('Alt', mac ? '⌥' : 'Alt')
    .replace('Shift', mac ? '⇧' : 'Shift')
    .split('+');
  return (
    <KbdGroup className="shrink-0" dir="ltr">
      {keys.map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
    </KbdGroup>
  );
}

export function TitlebarNavigation({
  visible,
  toggle,
  s,
}: {
  visible: boolean;
  toggle: () => void;
  s: DesktopState;
}) {
  const [active, setActive] = useState<string>();
  const label = visible
    ? t('Hide sidebar', 'Ocultar barra lateral')
    : t('Show sidebar', 'Mostrar barra lateral');
  const mac = s.platform === 'darwin';
  const sections = [
    ['file', t('File', 'Archivo')],
    ['edit', t('Edit', 'Editar')],
    ['view', t('View', 'Ver')],
    ['help', t('Help', 'Ayuda')],
  ];
  return (
    <nav className="titlebar-nav" aria-label={t('Application', 'Aplicación')}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        title={label}
        aria-expanded={visible}
        aria-controls="navigation"
        aria-keyshortcuts={shortcutKeys(mac, s.bindings.sidebar)}
        onClick={toggle}
      >
        <PanelLeft>
          <path
            d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4Z"
            fill={visible ? 'currentColor' : 'none'}
            stroke="none"
          />
        </PanelLeft>
      </Button>
      {!mac &&
        sections.map(([id, text], index) => (
          <Button
            key={id}
            variant="ghost"
            size="sm"
            aria-haspopup="menu"
            aria-expanded={active === id}
            onMouseDown={(event) => {
              // Keep the selection in the current field for native Edit commands.
              event.preventDefault();
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                event.currentTarget.click();
              } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                const buttons = event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>(
                  'button[aria-haspopup="menu"]',
                );
                const direction = event.key === 'ArrowLeft' ? -1 : 1;
                buttons[(index + direction + buttons.length) % buttons.length].focus();
              }
            }}
            onClick={async (event) => {
              setActive(id);
              await showMenu(id, event.currentTarget);
              setActive(undefined);
            }}
          >
            {text}
          </Button>
        ))}
    </nav>
  );
}

export function PrimarySidebar({
  s,
  page,
  openSettings,
}: {
  s: DesktopState;
  page: Screen;
  openSettings: () => void;
}) {
  const mac = s.platform === 'darwin';
  const { bindings } = s;
  return (
    <aside className="primary-sidebar" id="primary-sidebar" aria-label={t('Workspace', 'Espacio')}>
      <nav aria-label={t('Navigation', 'Navegación')}>
        {workspacePages().map(({ key, label, icon: Icon }) => (
          <a
            key={key}
            href={'#' + key}
            aria-description={
              key === 'windows' ? t('Open windows', 'Ventanas abiertas') + ' · ' + s.windows : undefined
            }
            aria-keyshortcuts={key === 'overview' ? shortcutKeys(mac, bindings.overview) : undefined}
            aria-current={key === page ? 'page' : undefined}
          >
            <Icon />
            <span>{label}</span>
            {key === 'windows' && (
              <Badge
                variant={page === key ? 'default' : 'outline'}
                className="ml-auto min-w-5 px-1.5 tabular-nums"
                aria-hidden="true"
              >
                {s.windows}
              </Badge>
            )}
          </a>
        ))}
      </nav>
      <footer>
        <Button
          variant="ghost"
          aria-current={isSettingsScreen(page) ? 'page' : undefined}
          aria-keyshortcuts={shortcutKeys(mac, bindings.settings)}
          onClick={openSettings}
        >
          <Settings data-icon="inline-start" />
          <span>{t('Settings', 'Ajustes')}</span>
          <span aria-hidden="true">
            <Keys mac={mac} value={bindings.settings} />
          </span>
        </Button>
        <div className="brand">
          <img src={mark} width="24" height="24" alt="" draggable={false} />
          <strong title={s.name}>{s.name}</strong>
        </div>
      </footer>
    </aside>
  );
}
