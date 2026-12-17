import { defineConfig } from 'vite';

// The sandbox exposes the Electron API through the single 'electron' module.
export default defineConfig({
  plugins: [
    {
      name: 'sandbox-electron',
      enforce: 'pre',
      transform(code, id) {
        if (id.replaceAll('\\', '/').includes('/ipc/_internal/preload/')) {
          return code.replaceAll('"electron/renderer"', '"electron"');
        }
      },
    },
  ],
});
