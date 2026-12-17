import { app, net, protocol, session, type WebContents } from 'electron';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const origin = 'app://desktop';
const development = !app.isPackaged && MAIN_WINDOW_VITE_DEV_SERVER_URL;
export const entry = development || origin + '/index.html';
export const allowDevTools = Boolean(development);

export function trusted(contents: WebContents) {
  if (contents.isDestroyed()) return false;
  const actual = new URL(contents.getURL());
  const expected = new URL(entry);
  return (
    actual.protocol === expected.protocol &&
    actual.host === expected.host &&
    !actual.username &&
    !actual.password &&
    (actual.pathname === '/index.html' || actual.pathname === '/')
  );
}

export function prepareSession() {
  const local = session.defaultSession;
  local.setPermissionCheckHandler(() => false);
  local.setPermissionRequestHandler((_contents, _permission, respond) => respond(false));
  local.webRequest.onHeadersReceived((details, callback) => {
    const headers = details.responseHeaders ?? {};
    if (details.resourceType === 'mainFrame') {
      const connect = development ? ' ws://' + new URL(development).host : '';
      headers['Content-Security-Policy'] = [
        "default-src 'none'; script-src 'self'" +
          (development ? " 'unsafe-inline'" : '') +
          "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'" +
          connect +
          "; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      ];
    }
    callback({ responseHeaders: headers });
  });
  if (development) return;
  const root = join(__dirname, '../renderer', MAIN_WINDOW_VITE_NAME);
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    // Serve the single HTML entry and the flat, hashed assets emitted by Vite.
    if (
      request.method !== 'GET' ||
      url.host !== 'desktop' ||
      !/^\/(index\.html|assets\/[\w.-]+\.(js|css|woff2|svg|png))$/.test(url.pathname)
    )
      return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(join(root, url.pathname)).href);
  });
}
