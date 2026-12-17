import { app, dialog } from 'electron';
import { displayLanguage } from '../shared/preferences';

type Document = {
  isDirty: () => boolean;
  save: () => Promise<void>;
};
const documents = new Set<Document>();

// A product registers its main-process document models and disposes each
// registration when that document closes. Do not send document data over IPC.
export function trackUnsavedWork(document: Document) {
  documents.add(document);
  return () => documents.delete(document);
}

export async function prepareUpdateRestart(language: string) {
  const dirty = [...documents].filter((document) => document.isDirty());
  if (!dirty.length) return true;
  const es = displayLanguage(language, app.getLocale()) === 'es';
  const { response } = await dialog.showMessageBox({
    type: 'question',
    message: es
      ? '¿Guardar los cambios antes de reiniciar para actualizar?'
      : 'Save your changes before restarting to update?',
    buttons: es ? ['Guardar y reiniciar', 'Cancelar'] : ['Save and restart', 'Cancel'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  });
  if (response !== 0) return false;
  for (const document of dirty) {
    if (documents.has(document) && document.isDirty()) await document.save();
  }
  // Another window may have made changes while the dialog or save was pending.
  return ![...documents].some((document) => document.isDirty());
}
