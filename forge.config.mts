import type { ForgeConfig } from '@electron-forge/shared-types';
import { randomUUID } from 'node:crypto';
import { existsSync, watch } from 'node:fs';
import { requestAppRestart } from '@electron-forge/core-utils/restart';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { MakerFlatpak } from '@electron-forge/maker-flatpak';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';
import { PublisherGitHub } from '@electron-forge/publisher-github';
import { tmpdir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { manifest, RebuildableMSIX, WindowsDevRuntime, windowsKitPath } from './build/windows.mts';
import identity from './app.config.json' with { type: 'json' };
import generated from './assets/generated/icons.json' with { type: 'json' };
import pkg from './package.json' with { type: 'json' };

const [owner, name] = identity.repository.split('/');
const testBuild = process.env.FORGE_TEST_BUILD;
const smoke = Boolean(testBuild);
const signing = process.env.SIGN_RELEASE === '1';
if (
  testBuild &&
  (signing ||
    process.env.npm_lifecycle_event !== 'package' ||
    !/^forge-desktop-[a-zA-Z0-9]{6}$/.test(testBuild))
)
  throw new Error('Test builds must use the isolated desktop test runner.');
function required(key: string) {
  const value = process.env[key];
  if (!value) throw new Error('Missing ' + key + ' for signed release');
  return value;
}
const mac = signing && process.platform === 'darwin';
const win = signing && process.platform === 'win32';
const icon = resolve('assets/generated/icon');
const linux = {
  icon: icon + '.png',
  categories: ['Utility'] as ['Utility'],
  mimeType: identity.features.deepLinks ? ['x-scheme-handler/' + identity.scheme] : [],
};
const windowsSign = win
  ? {
      certificateFile: required('WINDOWS_CERTIFICATE_FILE'),
      certificatePassword: required('WINDOWS_CERTIFICATE_PASSWORD'),
    }
  : undefined;
const config: ForgeConfig = {
  // A debug-enabled test build must never replace the normal package.
  ...(testBuild ? { outDir: resolve(tmpdir(), testBuild) } : {}),
  packagerConfig: {
    asar: true,
    icon,
    appBundleId: identity.id,
    extendInfo: { ElectronSquirrelPreventDowngrades: true },
    appCategoryType: 'public.app-category.utilities',
    executableName: process.platform === 'linux' ? pkg.name : pkg.productName,
    protocols: identity.features.deepLinks
      ? [{ name: pkg.productName, schemes: [identity.scheme] }]
      : [],
    extraResource: [
      icon + '.png',
      ...(process.platform === 'win32' ? [resolve('assets/generated', generated.windowsIcon)] : []),
      resolve('LICENSE'),
      resolve('THIRD_PARTY_NOTICES.txt'),
    ],
    windowsSign,
    ...(mac
      ? {
          osxSign: { identity: required('APPLE_SIGNING_IDENTITY') },
          osxNotarize: {
            appleId: required('APPLE_ID'),
            appleIdPassword: required('APPLE_APP_PASSWORD'),
            teamId: required('APPLE_TEAM_ID'),
          },
        }
      : {}),
  },
  rebuildConfig: {},
  hooks: {
    // Forge Vite 8.1.1 rebuilds main in a worker, where hotRestart cannot
    // reach the running app. Request the restart in the Forge parent instead.
    postStart: async (_config, child) => {
      const main = resolve(pkg.main);
      let timer: NodeJS.Timeout | undefined;
      const watcher = watch(dirname(main), { persistent: false }, (_, file) => {
        if (file !== basename(main)) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (existsSync(main)) requestAppRestart();
        }, 150);
      });
      child.once('exit', () => {
        clearTimeout(timer);
        watcher.close();
      });
    },
  },
  makers: [
    new RebuildableMSIX((arch) => ({
      outputFileName: () => '.staged-' + randomUUID(),
      appManifest: manifest(
        arch,
        win ? required('WINDOWS_PUBLISHER') : 'CN=' + pkg.productName + ' Development',
      ),
      windowsKitPath: windowsKitPath(),
      packageAssets: resolve('assets/generated/msix'),
      sign: win,
      windowsSignOptions: windowsSign,
    })),
    new MakerZIP({}, ['win32', 'darwin']),
    new MakerDMG({ format: 'ULFO', icon: icon + '.icns' }),
    new MakerDeb({ options: { ...linux, bin: pkg.name } }),
    new MakerRpm({ options: { ...linux, bin: pkg.name, license: pkg.license } }),
    new MakerFlatpak({
      options: {
        ...linux,
        id: identity.id,
        bin: pkg.name,
        base: 'org.electronjs.Electron2.BaseApp',
        baseVersion: '26.08',
        runtimeVersion: '26.08',
        // The Electron 26.08 BaseApp already ships Zypak. Skip the installer's
        // legacy Git checkout and use the runtime's bundled sandbox wrapper.
        modules: [],
        finishArgs: [
          '--share=ipc',
          '--socket=wayland',
          '--socket=fallback-x11',
          '--device=dri',
          '--env=TMPDIR=/var/tmp',
          '--talk-name=org.freedesktop.Notifications',
          '--talk-name=org.kde.StatusNotifierWatcher',
        ],
        // The installer puts its default PNG in pixmaps. Flatpak exports hicolor icons by app ID.
        files: [[linux.icon, `/share/icons/hicolor/512x512/apps/${identity.id}.png`]],
      },
    }),
  ],
  plugins: [
    ...(process.platform === 'win32' ? [new WindowsDevRuntime({ icon: generated.windowsIcon })] : []),
    new VitePlugin({
      build: [
        { entry: 'src/main.ts', config: 'vite.main.config.mts', target: 'main' },
        { entry: 'src/preload.ts', config: 'vite.preload.config.mts', target: 'preload' },
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.mts' }],
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: smoke,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
  publishers: [
    new PublisherGitHub({
      repository: { owner, name },
      draft: true,
      prerelease: pkg.version.includes('-'),
    }),
  ],
};
export default config;
