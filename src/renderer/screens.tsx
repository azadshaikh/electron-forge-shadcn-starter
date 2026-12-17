import { Bell, Copy, File, PanelsTopLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Line, Option } from '@/components/controls';
import { Demo } from '@/overview';
import { local as t, perform, type DesktopState } from '@/bridge';
import type { workspaceScreens } from '../shared/preferences';

export default function ScreenBody({
  page,
  s,
}: {
  page: Exclude<(typeof workspaceScreens)[number], 'overview'>;
  s: DesktopState;
}) {
  const unavailable = t(
    'Unavailable on this platform or build.',
    'No disponible en esta plataforma o versión.',
  );
  switch (page) {
    case 'windows':
      return (
        <>
          <h1>{t('Windows', 'Ventanas')}</h1>
          <p>
            {t(
              'Each window has its own navigation and shares the same preferences.',
              'Cada ventana tiene su propia navegación y comparte las preferencias.',
            )}
          </p>
          <section className="panel">
            <Line
              label={t('Open windows', 'Ventanas abiertas') + ' · ' + s.windows}
              detail={t(
                'Change the appearance in one window and watch the others update.',
                'Cambia el aspecto de una ventana para actualizar las demás.',
              )}
            >
              <Button onClick={() => perform('new')}>
                <PanelsTopLeft data-icon="inline-start" />
                {t('New window', 'Nueva ventana')}
              </Button>
            </Line>
            <Line
              label={t('Window size', 'Tamaño de ventana')}
              detail={t(
                'The last window position is saved when you close it.',
                'Se guarda la posición de la última ventana al cerrarla.',
              )}
            >
              <Button variant="outline" onClick={() => perform('maximize')}>
                {s.maximized ? t('Restore', 'Restaurar') : t('Maximize', 'Maximizar')}
              </Button>
            </Line>
            <Option
              name="background"
              label={t('Keep running in background', 'Seguir en segundo plano')}
              hint={
                s.tray
                  ? t(
                      'Close the last window to the tray. Use Quit to exit.',
                      'Cerrar la última ventana en la bandeja. Usa Salir para terminar.',
                    )
                  : unavailable
              }
              checked={s.background}
              disabled={!s.tray}
            />
            <Line
              label={t('Quit application', 'Salir de la aplicación')}
              detail={t(
                'Close all windows and stop background tasks.',
                'Cerrar todas las ventanas y tareas en segundo plano.',
              )}
            >
              <Button variant="outline" onClick={() => perform('quit')}>
                {t('Quit', 'Salir')}
              </Button>
            </Line>
          </section>
        </>
      );
    case 'native':
      return (
        <>
          <h1>{t('Native features', 'Funciones nativas')}</h1>
          <p>
            {t(
              'Try operating system integrations from the sandboxed renderer.',
              'Prueba las integraciones del sistema desde la interfaz aislada.',
            )}
          </p>
          <section className="panel">
            <Demo
              label={t('Send a notification', 'Enviar una notificación')}
              hint={
                s.notifications
                  ? t(
                      'Click the alert to return to this app.',
                      'Pulsa la alerta para volver a la aplicación.',
                    )
                  : unavailable
              }
              icon={Bell}
              action="notify"
              disabled={!s.notifications}
            />
            <Demo
              label={t('Select a local file', 'Seleccionar un archivo')}
              hint={t(
                'Only the file name will be displayed.',
                'Solo se mostrará el nombre del archivo.',
              )}
              icon={File}
              action="file"
            />
            <Demo
              label={t('Copy system info', 'Copiar información')}
              hint={t(
                'Copy versions without user or device identifiers.',
                'Copiar versiones sin identificadores personales.',
              )}
              icon={Copy}
              action="copy"
            />
            <Line
              label={t('Deep link', 'Enlace profundo')}
              detail={
                !s.deepLinks
                  ? unavailable
                  : s.scheme +
                    '://settings · ' +
                    (s.protocol
                      ? t('Registered', 'Registrado')
                      : s.platform === 'win32' && !s.packaged
                        ? t(
                            'Register links in the standalone Windows app.',
                            'Registra los enlaces en la aplicación independiente de Windows.',
                          )
                        : t('Registration required', 'Requiere registro'))
              }
            >
              <div className="flex gap-2">
                {s.deepLinks && !s.protocol && s.platform === 'win32' && s.packaged && (
                  <Button variant="outline" onClick={() => perform('register')}>
                    {t('Register', 'Registrar')}
                  </Button>
                )}
                <Button variant="outline" disabled={!s.deepLinks} onClick={() => perform('link')}>
                  {t('Copy link', 'Copiar enlace')}
                </Button>
              </div>
            </Line>
          </section>
        </>
      );
  }
}
