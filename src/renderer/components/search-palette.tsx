import { useState } from 'react';
import { ArrowUpRight, Copy, FolderOpen, PanelLeft, Plus } from 'lucide-react';
import { InputGroupButton } from '@/components/ui/input-group';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { Keys } from '@/components/navigation';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command';
import { local as t, perform, type DesktopState } from '@/bridge';
import { matches, matchingSettings, settingsPages, workspacePages } from '@/navigation';
import type { Screen } from '../../shared/preferences';

export default function SearchPalette({
  openPage,
  s,
  close,
  toggleSidebar,
  visible,
}: {
  s: DesktopState;
  openPage: (key: Screen) => void;
  close: () => void;
  toggleSidebar: () => void;
  visible: boolean;
}) {
  const [query, setQuery] = useState('');
  const mac = s.platform === 'darwin';
  const { bindings } = s;
  const title = t('Search', 'Buscar');
  const placeholder = t('Search pages, settings and actions…', 'Buscar páginas, ajustes y acciones…');
  const actions = [
    {
      key: 'new',
      label: t('New window', 'Nueva ventana'),
      icon: Plus,
      shortcut: bindings.newWindow,
      run: () => perform('new'),
    },
    {
      key: 'sidebar',
      label: visible
        ? t('Hide sidebar', 'Ocultar barra lateral')
        : t('Show sidebar', 'Mostrar barra lateral'),
      icon: PanelLeft,
      shortcut: bindings.sidebar,
      run: toggleSidebar,
    },
    {
      key: 'file',
      label: t('Open file picker', 'Seleccionar archivo'),
      icon: FolderOpen,
      run: () => perform('file'),
    },
    {
      key: 'copy',
      label: t('Copy system info', 'Copiar información'),
      icon: Copy,
      run: () => perform('copy'),
    },
    {
      key: 'github',
      label: t('GitHub repository', 'Repositorio GitHub'),
      icon: ArrowUpRight,
      run: () => perform('github'),
    },
  ];
  const groups = [
    {
      title: t('Workspace', 'Espacio'),
      items: workspacePages()
        .filter((item) => matches(query, item.label + ' ' + item.keywords))
        .map((item) => ({
          ...item,
          shortcut: item.key === 'overview' ? bindings.overview : undefined,
          run: () => openPage(item.key),
        })),
    },
    {
      title: t('Settings', 'Ajustes'),
      items: matchingSettings(settingsPages(s.name), query).map((item) => ({
        ...item,
        shortcut: item.key === 'settings' ? bindings.settings : undefined,
        run: () => openPage(item.key),
      })),
    },
    { title: t('Actions', 'Acciones'), items: actions.filter((item) => matches(query, item.label)) },
  ];
  const resultCount = groups.reduce((count, group) => count + group.items.length, 0);
  const dismiss = t('Close search', 'Cerrar búsqueda');
  return (
    <CommandDialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={title}
      description={placeholder}
      className="search-dialog"
    >
      <Command label={title} shouldFilter={false} vimBindings={false}>
        <CommandInput
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder={placeholder}
          endAdornment={
            <InputGroupButton
              aria-label={dismiss}
              aria-keyshortcuts="Escape"
              title={dismiss}
              onClick={close}
              onKeyDown={(event) => {
                // Enter on this button must not select a result through cmdk.
                if (event.key === 'Enter') event.stopPropagation();
              }}
            >
              <Kbd>Esc</Kbd>
            </InputGroupButton>
          }
        />
        <CommandList>
          <CommandEmpty>{t('No results found.', 'Sin resultados.')}</CommandEmpty>
          {groups.map(
            ({ title, items }) =>
              items.length > 0 && (
                <CommandGroup key={title} heading={title}>
                  {items.map(({ key, label, icon: Icon, run, shortcut }) => (
                    <CommandItem
                      key={key}
                      value={key}
                      onSelect={() => {
                        close();
                        void run();
                      }}
                    >
                      <Icon />
                      {label}
                      {shortcut && (
                        <CommandShortcut>
                          <Keys mac={mac} value={shortcut} />
                        </CommandShortcut>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ),
          )}
        </CommandList>
        {resultCount > 0 && (
          <footer className="mt-1 flex items-center gap-5 border-t px-3 pt-2 pb-1 text-xs text-muted-foreground">
            {resultCount > 1 && (
              <span className="inline-flex items-center gap-2">
                <KbdGroup>
                  <Kbd>↑</Kbd>
                  <Kbd>↓</Kbd>
                </KbdGroup>
                {t('Navigate', 'Navegar')}
              </span>
            )}
            <span className="inline-flex items-center gap-2">
              <Kbd>↵</Kbd>
              {t('Select', 'Seleccionar')}
            </span>
          </footer>
        )}
      </Command>
    </CommandDialog>
  );
}
