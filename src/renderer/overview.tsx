import {
  Atom,
  Bell,
  Box,
  ChevronRight,
  CircleCheck,
  Copy,
  ExternalLink,
  FolderOpen,
  Hexagon,
  Layers,
  Plus,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Stack } from '@/components/stack';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { local as t, perform, type DesktopState } from '@/bridge';

export function Demo({
  icon: Icon,
  label,
  hint,
  action,
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  hint: string;
  action: string;
  disabled?: boolean;
}) {
  return (
    <button type="button" disabled={disabled} className="demo" onClick={() => perform(action)}>
      <span className="tile">
        <Icon />
      </span>
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <ChevronRight className="chevron" />
    </button>
  );
}
export function Overview({ s }: { s: DesktopState }) {
  const runtime: [string, LucideIcon, string][] = [
    ['Electron', Atom, s.electron],
    ['Chromium', CircleCheck, s.chromium],
    ['Node.js', Hexagon, s.node],
    ['Forge', Box, s.forge],
  ];
  return (
    <>
      <section className="hero">
        <Stack />
        <div className="intro">
          <div className="eyebrow">
            <Layers size={15} /> Electron Forge {s.forge.split('.')[0]}
          </div>
          <h1>{t('Desktop playground', 'Taller de escritorio')}</h1>
          <p>
            {t(
              'Explore native features in a working Electron app built with React, TypeScript and shadcn/ui.',
              'Explora funciones nativas de Electron con React, TypeScript y shadcn/ui.',
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => perform('new')}>
              <Plus data-icon="inline-start" />
              {t('New window', 'Nueva ventana')}
            </Button>
            <Button variant="secondary" onClick={() => perform('github')}>
              {t('View source', 'Ver código')}
              <ExternalLink data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </section>
      <div className="overview-grid">
        <section>
          <h2>{t('Quick actions', 'Acciones rápidas')}</h2>
          <div className="panel actions">
            <Demo
              label={t('Send a notification', 'Enviar una notificación')}
              hint={
                s.notifications
                  ? t('Show a native desktop alert', 'Mostrar una alerta del sistema')
                  : t('Unavailable on this device', 'No disponible')
              }
              icon={Bell}
              action="notify"
              disabled={!s.notifications}
            />
            <Demo
              label={t('Open file picker', 'Seleccionar archivo')}
              hint={t('Try the system file dialog', 'Abrir el selector del sistema')}
              icon={FolderOpen}
              action="file"
            />
            <Demo
              label={t('Copy system info', 'Copiar información')}
              hint={t('Copy runtime versions to the clipboard', 'Copiar las versiones al portapapeles')}
              icon={Copy}
              action="copy"
            />
          </div>
        </section>
        <section>
          <div className="heading-row">
            <h2>{t('Runtime', 'Entorno')}</h2>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    aria-label={t('Copy versions', 'Copiar versiones')}
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => perform('copy')}
                  >
                    <Copy />
                  </Button>
                }
              />
              <TooltipContent>{t('Copy versions', 'Copiar versiones')}</TooltipContent>
            </Tooltip>
          </div>
          <dl className="panel runtime">
            {runtime.map(([key, Icon, value]) => (
              <div key={key}>
                <dt>
                  <Icon />
                  {key}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
