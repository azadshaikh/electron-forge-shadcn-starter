import { Desktop, type IDesktopRenderer, type DesktopState } from '../ipc/renderer/starter';
import { toast } from '@/components/ui/toast';
import { isScreen, type Screen } from '../shared/preferences';

export type { DesktopState };
export const bridge = Desktop as IDesktopRenderer | undefined;
export function route(): Screen {
  const name = location.hash.slice(1);
  return isScreen(name) ? name : 'overview';
}
export function navigate(name: string) {
  if (isScreen(name)) location.hash = name;
}
export function local(en: string, es: string) {
  return document.documentElement.lang === 'es' ? es : en;
}
function actionUnavailable() {
  toast.add({
    type: 'error',
    title: local('Action unavailable', 'Acción no disponible'),
    description: local(
      'Check your system settings or try again.',
      'Revisa la configuración del sistema o inténtalo de nuevo.',
    ),
  });
}
export async function showMenu(section: string, button: HTMLButtonElement) {
  const { left, bottom } = button.getBoundingClientRect();
  if (!(await bridge?.ShowMenu(section, left, bottom + 4).catch(() => false))) actionUnavailable();
}
export async function perform(action: string) {
  try {
    if (!bridge) throw new Error();
    const result = await bridge.Perform(action);
    if (result === 'unavailable') throw new Error();
    if (result.startsWith('file:'))
      toast.add({ title: local('Selected file', 'Archivo seleccionado'), description: result.slice(5) });
    if (result === 'ok' && ['copy', 'link'].includes(action))
      toast.add({ title: local('Copied to clipboard', 'Copiado al portapapeles'), type: 'success' });
  } catch {
    actionUnavailable();
  }
}
export async function change(key: string, value: string | boolean) {
  try {
    if (!(await bridge?.Change(key, String(value)))) throw new Error();
  } catch {
    toast.add({
      type: 'error',
      title: local('Setting could not be saved', 'No se pudo guardar el ajuste'),
      description: local(
        'Check permissions and shortcut availability.',
        'Comprueba los permisos y los atajos disponibles.',
      ),
    });
  }
}
