import { ExternalLink, Monitor, Moon, Plus, RefreshCw, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Choice, Option } from '@/components/controls';
import { Stack } from '@/components/stack';
import { Shortcuts } from '@/components/shortcuts';
import { SettingsGroup, SettingsRow, SelectSetting } from '@/components/settings-layout';
import { local as t, perform, type DesktopState } from '@/bridge';
import type { SettingsScreen } from '../shared/preferences';

type Props = { s: DesktopState };

function General({ s }: Props) {
  const windows = s.platform === 'win32';
  const launchHint = s.canLaunch
    ? t(`Start ${s.name} when you sign in.`, `Iniciar ${s.name} al iniciar sesión.`)
    : s.osManagedStartup
      ? t('Manage startup in Windows Settings.', 'Gestiona el inicio en los ajustes de Windows.')
      : !s.packaged && (windows || s.platform === 'darwin')
        ? t('Available in the packaged app.', 'Disponible en la aplicación empaquetada.')
        : t('Unavailable on this platform or build.', 'No disponible en esta plataforma o versión.');
  return (
    <>
      <SettingsGroup title={t('Appearance', 'Apariencia')}>
        <SelectSetting
          name="theme"
          label={t('Theme', 'Tema')}
          hint={t(
            'Choose light, dark, or match your system.',
            'Elige el modo claro, oscuro o del sistema.',
          )}
          value={s.theme}
          options={[
            ['system', t('System', 'Sistema')],
            ['light', t('Light', 'Claro')],
            ['dark', t('Dark', 'Oscuro')],
          ]}
        />
        <SelectSetting
          name="language"
          label={t('Language', 'Idioma')}
          hint={t('Choose your preferred display language.', 'Elige el idioma de la interfaz.')}
          value={s.language}
          options={[
            ['system', t('System Default', 'Predeterminado')],
            ['en', 'English'],
            ['es', 'Español'],
          ]}
        />
      </SettingsGroup>
      <SettingsGroup title={t('Startup and window', 'Inicio y ventana')}>
        <Option
          name="launch"
          label={
            windows
              ? t('Launch at Windows sign-in', 'Abrir al iniciar sesión en Windows')
              : t('Launch at login', 'Abrir al iniciar sesión')
          }
          hint={launchHint}
          disabled={!s.canLaunch}
          checked={s.launch}
        />
        <Option
          name="background"
          label={t('Keep running when the window closes', 'Seguir activo al cerrar la ventana')}
          hint={
            s.tray
              ? t(
                  `Keep ${s.name} in the tray after closing the last window.`,
                  `Mantener ${s.name} en la bandeja al cerrar la última ventana.`,
                )
              : t('The system tray is unavailable.', 'La bandeja del sistema no está disponible.')
          }
          checked={s.background}
          disabled={!s.tray}
        />
      </SettingsGroup>
      <p className="settings-note">
        {t(
          'Changes are saved on this device and apply to all open windows.',
          'Los cambios se guardan en este dispositivo y se aplican a todas las ventanas abiertas.',
        )}
        {s.tray &&
          ' ' +
            t(
              'Choose Quit from the tray menu to close the app completely.',
              'Elige Salir en el menú de la bandeja para cerrar la aplicación por completo.',
            )}
      </p>
    </>
  );
}

function Appearance({ s }: Props) {
  const theme = t('Theme', 'Tema');
  return (
    <>
      <SettingsGroup title={t('Display', 'Pantalla')}>
        <SettingsRow label={theme} hint={t('Choose a color mode.', 'Elige un modo de color.')}>
          <Choice
            name="theme"
            value={s.theme}
            label={theme}
            choices={[
              [
                'light',
                <>
                  <Sun data-icon="inline-start" />
                  {t('Light', 'Claro')}
                </>,
              ],
              [
                'dark',
                <>
                  <Moon data-icon="inline-start" />
                  {t('Dark', 'Oscuro')}
                </>,
              ],
              [
                'system',
                <>
                  <Monitor data-icon="inline-start" />
                  {t('System', 'Sistema')}
                </>,
              ],
            ]}
          />
        </SettingsRow>
      </SettingsGroup>
      <section className="sample">
        <Stack />
        <Badge variant="outline">shadcn/ui</Badge>
        <h2>{t('Live preview', 'Vista previa')}</h2>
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
      </section>
    </>
  );
}

function canCheck(s: DesktopState) {
  return s.updates && ['idle', 'current', 'error'].includes(s.status);
}

function Updates({ s }: Props) {
  const messages: Record<string, string> = {
    idle: t('Ready to check', 'Listo para comprobar'),
    checking: t('Checking for updates…', 'Buscando actualizaciones…'),
    preparing: t('Preparing to restart…', 'Preparando el reinicio…'),
    current: t('Up to date', 'Todo actualizado'),
    downloading: t('Downloading update…', 'Descargando actualización…'),
    ready: t(
      'Restart to finish installing the update.',
      'Reinicia para terminar de instalar la actualización.',
    ),
    error: t('Update check failed. Try again.', 'Error de actualización. Vuelve a intentarlo.'),
  };
  const unavailable =
    s.platform === 'linux'
      ? t('Use your package manager or Flatpak to update.', 'Usa el gestor de paquetes o Flatpak.')
      : t(
          'Automatic updates are unavailable in this build. Find the latest version on GitHub.',
          'Esta versión no admite actualizaciones automáticas. Busca la última versión en GitHub.',
        );
  return (
    <>
      <SettingsGroup title={t('Current version', 'Versión actual')}>
        <SettingsRow
          label={s.name + ' · ' + s.version}
          hint={s.updates ? messages[s.status] : unavailable}
        >
          {s.updates ? (
            <Button
              disabled={!canCheck(s) && s.status !== 'ready'}
              onClick={() => perform(s.status === 'ready' ? 'restart' : 'updates')}
            >
              <RefreshCw data-icon="inline-start" />
              {s.status === 'ready' ? t('Restart now', 'Reiniciar') : t('Check now', 'Comprobar')}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => perform('releases')}>
              {t('View releases', 'Ver versiones')}
              <ExternalLink data-icon="inline-end" />
            </Button>
          )}
        </SettingsRow>
        {s.notes && (
          <SettingsRow label={t('Release notes', 'Notas de versión')} hint={s.notes} compact>
            {null}
          </SettingsRow>
        )}
      </SettingsGroup>
      <SettingsGroup title={t('Update preferences', 'Preferencias de actualización')}>
        <Option
          name="automatic"
          label={t('Check automatically', 'Comprobar automáticamente')}
          hint={t('On startup and every four hours.', 'Al inicio y cada cuatro horas.')}
          checked={s.automatic}
          disabled={!canCheck(s)}
        />
        <SelectSetting
          name="channel"
          label={t('Release channel', 'Canal de versiones')}
          hint={t('Beta builds may be less stable.', 'Las versiones beta pueden ser menos estables.')}
          value={s.channel}
          disabled={!canCheck(s)}
          options={[
            ['stable', t('Stable', 'Estable')],
            ['beta', 'Beta'],
          ]}
        />
      </SettingsGroup>
    </>
  );
}

export const settingsContent: Record<SettingsScreen, React.ComponentType<Props>> = {
  settings: General,
  appearance: Appearance,
  shortcuts: Shortcuts,
  updates: Updates,
};
