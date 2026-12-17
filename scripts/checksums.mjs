import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
const root = join('out', 'make');
const files = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter((x) => x.isFile() && x.name !== 'SHA256SUMS')
  .map((x) => join(x.parentPath, x.name))
  .sort();
if (!files.length) throw new Error('No artifacts found.');
const lines = [];
for (const file of files) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  lines.push(hash.digest('hex') + '  ' + relative(root, file).split(sep).join('/'));
}
await writeFile(join(root, 'SHA256SUMS'), lines.join('\n') + '\n');
console.log('Wrote checksums for ' + files.length + ' files in ' + root);
