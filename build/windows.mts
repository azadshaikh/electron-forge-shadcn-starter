import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { cp, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { maintainDevCache, runtimeMarker } from './dev-cache.mts';
import { MakerMSIX } from '@electron-forge/maker-msix';
import { PluginBase } from '@electron-forge/plugin-base';
import { resedit } from '@electron/packager/resedit';
import { windowsProductName } from '../src/shared/windows.ts';
import config from '../app.config.json' with { type: 'json' };
import pkg from '../package.json' with { type: 'json' };

// Electron creates the Windows notification shortcut from the executable's
// ProductName and icon. A distinct dev name keeps the installed shortcut intact.
export class WindowsDevRuntime extends PluginBase<{ icon: string }> {
  name = 'windows-dev-runtime';

  override async startLogic() {
    if (process.env.ELECTRON_OVERRIDE_DIST_PATH) return false as const;
    const source = createRequire(import.meta.url)('electron') as string;
    const productName = windowsProductName(pkg.productName, false);
    const key = createHash('sha256')
      .update(
        JSON.stringify([pkg.devDependencies.electron, process.arch, productName, this.config.icon]),
      )
      .digest('hex')
      .slice(0, 16);
    const cache = resolve('node_modules/.cache/forge-win32');
    const runtime = join(cache, key);
    // The basename must remain electron.exe for app.isPackaged to be false.
    const executable = join(runtime, 'electron.exe');
    await mkdir(cache, { recursive: true });
    await maintainDevCache(cache, key).catch(() => console.warn('Skipped dev runtime cache cleanup.'));
    if (existsSync(executable)) return executable;

    const staging = await mkdtemp(join(cache, 'build-'));
    try {
      await cp(dirname(source), staging, { recursive: true });
      await resedit(join(staging, 'electron.exe'), {
        productName,
        iconPath: resolve('assets/generated', this.config.icon),
        win32Metadata: { FileDescription: pkg.productName },
      });
      await writeFile(join(staging, runtimeMarker), key, { flag: 'wx' });
      await rename(staging, runtime);
    } finally {
      await rm(staging, { recursive: true, force: true });
    }
    return executable;
  }
}

// Forge 8.1.1 refuses to move an MSIX onto an existing file. Keep the last
// good package until the replacement has finished building and signing.
export class RebuildableMSIX extends MakerMSIX {
  override async make(options: Parameters<MakerMSIX['make']>[0]) {
    const [staged] = await super.make(options);
    const artifact = join(
      dirname(staged),
      basename(options.dir) + '-' + options.packageJSON.version + '.msix',
    );
    await rename(staged, artifact);
    return [artifact];
  }
}

export function windowsKitPath() {
  if (process.platform !== 'win32') return undefined;
  if (process.env.WINDOWS_KIT_PATH) return process.env.WINDOWS_KIT_PATH;
  const bin = resolve(
    process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)',
    'Windows Kits',
    '10',
    'bin',
  );
  const versions = existsSync(bin)
    ? readdirSync(bin)
        .filter((v) => /^10\.0\.\d+\.\d+$/.test(v))
        .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
    : [];
  for (const ver of versions) {
    for (const arch of process.arch === 'arm64' ? ['arm64', 'x64'] : ['x64']) {
      const dir = resolve(bin, ver, arch);
      if (['makeappx', 'makepri', 'signtool'].every((tool) => existsSync(resolve(dir, tool + '.exe'))))
        return dir;
    }
  }
  throw new Error(
    'Install the Windows SDK or set WINDOWS_KIT_PATH to its architecture-specific binary directory.',
  );
}

function xml(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// The publisher must match the full subject of the signing certificate.
export function manifest(arch: string, publisher: string) {
  const name = xml(pkg.productName);
  const version = pkg.version.split('-')[0] + '.0';
  const target = arch === 'ia32' ? 'x86' : arch;
  const protocol = config.features.deepLinks
    ? `<uap:Extension Category="windows.protocol"><uap:Protocol Name="${xml(config.scheme)}"/></uap:Extension>`
    : '';
  const startup = config.features.launchAtLogin
    ? `<desktop:Extension Category="windows.startupTask" Executable="app\\${name}.exe" EntryPoint="Windows.FullTrustApplication"><desktop:StartupTask TaskId="Startup" Enabled="false" DisplayName="${name}" /></desktop:Extension>`
    : '';
  const file = resolve('assets/generated', target, 'AppxManifest.xml');
  mkdirSync(resolve('assets/generated', target), { recursive: true });
  writeFileSync(
    file,
    `<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10" xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10" xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities" xmlns:desktop="http://schemas.microsoft.com/appx/manifest/desktop/windows10" IgnorableNamespaces="uap desktop rescap">
<Identity Name="${xml(config.id)}" ProcessorArchitecture="${target}" Version="${version}" Publisher="${xml(publisher)}" />
<Properties><DisplayName>${name}</DisplayName><PublisherDisplayName>${xml(pkg.author.name)}</PublisherDisplayName><Logo>assets\\icon.png</Logo></Properties>
<Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" /></Dependencies>
<Resources><Resource Language="en-US"/></Resources>
<Applications><Application Id="App" Executable="app\\${name}.exe" EntryPoint="Windows.FullTrustApplication">
<uap:VisualElements DisplayName="${name}" Description="${xml(pkg.description)}" Square44x44Logo="assets\\Square44x44Logo.png" Square150x150Logo="assets\\Square150x150Logo.png" BackgroundColor="transparent"/>
${protocol || startup ? '<Extensions>' + protocol + startup + '</Extensions>' : ''}
</Application></Applications>
<Capabilities><rescap:Capability Name="runFullTrust"/><Capability Name="internetClient"/></Capabilities>
</Package>`,
  );
  return file;
}
