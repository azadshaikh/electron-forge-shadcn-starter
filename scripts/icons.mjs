import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

export function renderIcons(svg) {
  const files = new Map();
  const write = (name, data) => files.set('assets/generated/' + name, data);
  // Keep rendering identical across hosts. Logos should use paths for lettering.
  const font = { loadSystemFonts: false };
  const input = new Resvg(svg, { font });
  if (!input.width || input.width !== input.height)
    throw new Error('Provide a square SVG with a nonzero size or viewBox.');
  function png(value) {
    const image = new Resvg(svg, { font, fitTo: { mode: 'width', value } }).render();
    if (value === 512 && !image.pixels.some((pixel, i) => i % 4 === 3 && pixel > 0))
      throw new Error('The SVG did not render any visible artwork.');
    return image.asPng();
  }
  write('icon.png', png(512));
  for (const size of [44, 150]) write('msix/Square' + size + 'x' + size + 'Logo.png', png(size));
  write('msix/icon.png', png(50));
  const layers = [16, 20, 24, 32, 40, 48, 64, 80, 96, 128, 256].map((size) => ({
    size,
    data: png(size),
  }));
  const ico = Buffer.alloc(6 + 16 * layers.length);
  ico.writeUInt16LE(1, 2);
  ico.writeUInt16LE(layers.length, 4);
  let offset = ico.length;
  for (const [i, { size, data }] of layers.entries()) {
    const n = 6 + i * 16;
    ico[n] = ico[n + 1] = size % 256;
    ico.writeUInt16LE(1, n + 4);
    ico.writeUInt16LE(32, n + 6);
    ico.writeUInt32LE(data.length, n + 8);
    ico.writeUInt32LE(offset, n + 12);
    offset += data.length;
  }
  const windows = Buffer.concat([ico, ...layers.map((x) => x.data)]);
  // Explorer caches icons by path. A new image needs a new resource name,
  // even when the app ID and install directory are unchanged.
  const digest = createHash('sha256').update(windows).digest('hex').slice(0, 16);
  const windowsIcon = 'taskbar-' + digest + '.ico';
  write('icon.ico', windows);
  write(windowsIcon, windows);
  write('icons.json', Buffer.from(JSON.stringify({ windowsIcon }) + '\n'));
  function chunk(tag, data) {
    const header = Buffer.alloc(8);
    header.write(tag);
    header.writeUInt32BE(data.length + 8, 4);
    return Buffer.concat([header, data]);
  }
  write(
    'icon.icns',
    chunk(
      'icns',
      Buffer.concat(
        ['icp4', 'icp5', 'icp6', 'ic07', 'ic08', 'ic09', 'ic10'].map((tag, i) =>
          chunk(tag, png(16 * 2 ** i)),
        ),
      ),
    ),
  );
  return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [file, bytes] of renderIcons(readFileSync('assets/mark.svg'))) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
}
