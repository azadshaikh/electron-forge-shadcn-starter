import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { bridge, local as t, type DesktopState } from '@/bridge';
import { Keys } from '@/components/navigation';
import { SettingsGroup, SettingsRow } from '@/components/settings-layout';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  acceleratorFor,
  defaultBindings,
  isShortcut,
  shortcutNames,
  type Shortcut,
} from '../../shared/shortcuts';

function label(name: Shortcut) {
  return {
    search: t('Search', 'Buscar'),
    settings: t('Settings', 'Ajustes'),
    sidebar: t('Toggle sidebar', 'Mostrar u ocultar la barra lateral'),
    overview: t('Overview', 'Resumen'),
    newWindow: t('New window', 'Nueva ventana'),
    global: t('Show app', 'Mostrar aplicación'),
  }[name];
}

function warning(reason: string, mac: boolean) {
  if (isShortcut(reason))
    return t('Already used by “' + label(reason) + '”.', 'Ya se usa para «' + label(reason) + '».');
  if (reason === 'reserved')
    return t('Reserved by the app or system.', 'Reservado por la aplicación o el sistema.');
  if (reason === 'unavailable')
    return t(
      'The system could not register this shortcut. It may be in use by another app.',
      'No se pudo registrar el atajo. Quizá lo use otra aplicación.',
    );
  if (reason === 'invalid')
    return mac
      ? t(
          'Use ⌘ or Option with a letter, number or function key.',
          'Usa ⌘ u Opción con una letra, un número o una tecla de función.',
        )
      : t(
          'Use Ctrl or Alt with a letter, number or function key.',
          'Usa Ctrl o Alt con una letra, un número o una tecla de función.',
        );
  return t('Could not save this shortcut.', 'No se pudo guardar el atajo.');
}

function Recorder({
  name,
  value,
  mac,
  disabled,
  save,
  clearError,
  error,
}: {
  name: Shortcut;
  value: string;
  mac: boolean;
  disabled: boolean;
  save: (name: Shortcut, value?: string) => void;
  clearError: () => void;
  error?: string;
}) {
  const [recording, setRecording] = useState(false);
  const pending = useRef<string | undefined>(undefined);
  const id = 'shortcut-' + name;

  useEffect(() => {
    if (!recording || !bridge) return;
    const api = bridge;
    const cancel = () => setRecording(false);
    const stop = api.onCapturedGlobal((binding) => {
      cancel();
      save(name, binding);
    });
    window.addEventListener('blur', cancel);
    void api.RecordShortcut(true).catch(cancel);
    return () => {
      stop();
      window.removeEventListener('blur', cancel);
      void api.RecordShortcut(false).catch(() => {});
    };
  }, [recording, name, save]);

  return (
    <SettingsRow
      id={id}
      label={label(name)}
      disabled={disabled}
      hint={
        !recording &&
        error && (
          <span role="alert" className="text-destructive">
            {warning(error, mac)}
          </span>
        )
      }
    >
      <div className="shortcut-control">
        <Button
          id={id}
          variant="outline"
          disabled={disabled}
          aria-pressed={recording}
          aria-describedby={!recording && error ? id + '-hint' : undefined}
          aria-label={
            t('Change shortcut for ', 'Cambiar atajo para ') +
            label(name) +
            ' · ' +
            value.replace('CommandOrControl', mac ? 'Cmd' : 'Ctrl')
          }
          onClick={(event) => {
            event.currentTarget.focus();
            pending.current = undefined;
            clearError();
            setRecording(!recording);
          }}
          onBlur={() => setRecording(false)}
          onKeyDownCapture={(event) => {
            if (!recording) return;
            if (event.key === 'Tab') {
              setRecording(false);
              return;
            }
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'Escape') {
              setRecording(false);
              return;
            }
            if (
              event.repeat ||
              event.nativeEvent.isComposing ||
              ['Control', 'Shift', 'Meta', 'Alt', 'AltGraph'].includes(event.key)
            )
              return;
            pending.current = event.getModifierState('AltGraph')
              ? undefined
              : acceleratorFor(event, mac);
            if (!pending.current) {
              save(name);
              setRecording(false);
            }
          }}
          onKeyUpCapture={(event) => {
            if (!recording) return;
            event.preventDefault();
            event.stopPropagation();
            if (pending.current) {
              setRecording(false);
              save(name, pending.current);
              pending.current = undefined;
            }
          }}
        >
          {recording ? (
            <span role="status">{t('Press keys…', 'Pulsa las teclas…')}</span>
          ) : (
            <Keys mac={mac} value={value} />
          )}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled || value === defaultBindings[name]}
          aria-label={t('Reset ', 'Restablecer ') + label(name)}
          onClick={() => save(name, '')}
        >
          {t('Reset', 'Restablecer')}
        </Button>
      </div>
    </SettingsRow>
  );
}

export function Shortcuts({ s }: { s: DesktopState }) {
  const mac = s.platform === 'darwin';
  const [error, setError] = useState<{ name: string; reason: string }>();
  const [saving, setSaving] = useState(false);
  const changed = shortcutNames.some((name) => s.bindings[name] !== defaultBindings[name]);
  const save = useCallback(async (name: string, value?: string) => {
    if (value === undefined) {
      setError({ name, reason: 'invalid' });
      return;
    }
    setSaving(true);
    const result = await bridge?.SetShortcut(name, value).catch(() => 'save-failed');
    setError(result === 'ok' ? undefined : { name, reason: result ?? 'save-failed' });
    setSaving(false);
  }, []);
  function row(name: Shortcut) {
    return (
      <Recorder
        key={name}
        name={name}
        mac={mac}
        value={s.bindings[name]}
        disabled={saving || (name === 'global' && !s.canShortcut)}
        error={error?.name === name ? error.reason : undefined}
        save={save}
        clearError={() => setError(undefined)}
      />
    );
  }
  return (
    <>
      <SettingsGroup
        title={t('Navigation', 'Navegación')}
        action={
          <Button
            size="sm"
            variant="ghost"
            disabled={!changed || saving}
            onClick={() => save('all', '')}
          >
            <RotateCcw data-icon="inline-start" />
            {t('Reset all', 'Restablecer todo')}
          </Button>
        }
      >
        {shortcutNames.filter((name) => name !== 'global').map(row)}
      </SettingsGroup>
      {error?.name === 'all' && (
        <p role="alert" className="settings-note text-destructive">
          {warning(error.reason, mac)}
        </p>
      )}
      <SettingsGroup title={t('System-wide', 'Todo el sistema')}>
        <SettingsRow
          id="shortcut"
          label={t('Global shortcut', 'Atajo global')}
          hint={
            !s.canShortcut ? (
              t('Unavailable in this build.', 'No disponible en esta versión.')
            ) : error?.name === 'enable' || s.shortcutUnavailable ? (
              <span role="alert" className="text-destructive">
                {warning('unavailable', mac)}
              </span>
            ) : !s.shortcut ? (
              t(
                'Enable to check availability and use it outside the app.',
                'Actívalo para comprobar su disponibilidad y usarlo fuera de la aplicación.',
              )
            ) : (
              t(
                'Use this shortcut even when another app is active.',
                'Usa este atajo incluso cuando otra aplicación esté activa.',
              )
            )
          }
          compact
          disabled={!s.canShortcut}
        >
          <Switch
            id="shortcut"
            aria-describedby="shortcut-hint"
            checked={s.shortcut}
            disabled={!s.canShortcut || saving}
            onCheckedChange={async (active) => {
              setSaving(true);
              const ok = await bridge?.Change('shortcut', String(active)).catch(() => false);
              setError(ok ? undefined : { name: 'enable', reason: 'unavailable' });
              setSaving(false);
            }}
          />
        </SettingsRow>
        {row('global')}
      </SettingsGroup>
    </>
  );
}
