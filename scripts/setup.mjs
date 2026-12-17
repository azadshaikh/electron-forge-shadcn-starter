import { dirname } from 'node:path';
import { renderIcons } from './icons.mjs';
import accents from '../src/shared/accents.json' with { type: 'json' };
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

function schemeFromName(name) {
  return name.toLowerCase().replace(/[ -]+/g, '');
}

export function validate({ name, id, scheme, repo, source, author }) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9 -]{0,46}[a-zA-Z0-9]$/.test(name ?? ''))
    throw new Error('Use a product name of 2–48 letters, digits, spaces or hyphens.');
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)) throw new Error('Reserved Windows filename.');
  if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/.test(id ?? '') || id.length > 50)
    throw new Error('Use a lowercase reverse DNS app ID with 3+ segments, up to 50 characters.');
  if (
    !/^[a-z][a-z0-9.-]{2,35}$/.test(scheme ?? '') ||
    [
      'app',
      'http',
      'https',
      'file',
      'mailto',
      'tel',
      'sms',
      'data',
      'javascript',
      'ftp',
      'ws',
      'wss',
      'shell',
      'about',
      'blob',
    ].includes(scheme)
  )
    throw new Error(
      'Choose a unique URL scheme with --scheme. Use 3–36 lowercase letters, digits, dots or hyphens, starting with a letter.',
    );
  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9-]*\/[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(repo ?? '') ||
    repo.endsWith('.git')
  )
    throw new Error('Supply a GitHub owner/repository.');
  if (!author?.trim() || /[\r\n<>]/.test(author)) throw new Error('Supply a plain author name.');
  if (source && !/^[a-f0-9]{40}$/.test(source)) throw new Error('Supply a full starter commit SHA.');
}

const fields = {
  name: 'Product name',
  id: 'Reverse DNS ID',
  scheme: 'URL scheme',
  repo: 'GitHub owner/repository',
  author: 'Author',
};

async function askForIdentity(values) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (const [field, label] of Object.entries(fields)) {
      if (!values[field] && !process.stdin.isTTY) throw new Error('Missing --' + field);
      values[field] ??= (await prompt.question(label + ' > ')).trim();
    }
  } finally {
    prompt.close();
  }
}

function checkMetadata(pkg, lock, config, html) {
  validate({
    name: pkg.productName,
    id: config.id,
    scheme: config.scheme,
    repo: config.repository,
    source: config.starterRevision,
    author: pkg.author.name,
  });
  for (const key of ['primaryColor', 'secondaryColor']) {
    if (typeof config[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(config[key]))
      throw new Error('Use a six-digit hex color for ' + key + ', such as #c8430b.');
  }
  if (!pkg.description?.trim() || /[\r\n]/.test(pkg.description))
    throw new Error('Supply a single-line product description.');
  if (!html.includes('<title>' + pkg.productName + '</title>'))
    throw new Error('The HTML title must match productName.');
  if (pkg.repository.url !== 'https://github.com/' + config.repository + '.git')
    throw new Error('Package repository and release repository disagree.');
  for (const meta of [lock, lock.packages['']]) {
    if (meta.name !== pkg.name || meta.version !== pkg.version)
      throw new Error('The package and lockfile identities disagree.');
  }
}

// Validate and render everything in memory before changing any tracked file.
function apply(files, preview, check) {
  const changes = [];
  for (const [file, value] of files) {
    const before = existsSync(file) ? readFileSync(file) : undefined;
    const after = Buffer.from(value);
    if (!before?.equals(after)) changes.push({ file, before, after });
  }
  if (check) {
    if (changes.length)
      throw new Error(
        'Stale or missing icons. Run npm run icons.\n' + changes.map((c) => c.file).join('\n'),
      );
    console.log('Product metadata and generated icons match.');
    return;
  }
  if (!changes.length) return console.log('Branding is already up to date.');
  for (const item of changes) console.log((preview ? 'Would update ' : 'Updating ') + item.file);
  if (preview) return;
  const applied = [];
  try {
    for (const change of changes) {
      mkdirSync(dirname(change.file), { recursive: true });
      applied.push(change);
      writeFileSync(change.file, change.after);
    }
  } catch (error) {
    for (const { file, before } of applied.reverse()) {
      if (before) writeFileSync(file, before);
      else rmSync(file, { force: true });
    }
    throw error;
  }
}

async function setup() {
  const { values } = parseArgs({
    options: {
      ...Object.fromEntries(
        [...Object.keys(fields), 'source', 'logo', 'accent', 'primary', 'secondary', 'description'].map(
          (key) => [key, { type: 'string' }],
        ),
      ),
      'dry-run': { type: 'boolean' },
      rebrand: { type: 'boolean' },
      check: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  const { rebrand, check, logo, accent, primary, secondary, description } = values;
  if (values.help || (rebrand && Object.keys(values).every((k) => ['rebrand', 'dry-run'].includes(k)))) {
    console.log(
      'For a new app, run npm run setup -- --name NAME --id ID [--scheme SCHEME] --repo OWNER/REPO --author AUTHOR [--source SHA]',
    );
    console.log(
      'For an existing app, run npm run rebrand -- [--name NAME] [--scheme SCHEME] [--description TEXT] [--logo FILE.svg] [--accent ' +
        Object.keys(accents).join('|') +
        ']',
    );
    console.log(
      'Name-based schemes follow --name. Use --scheme to set a custom prefix such as northstudio.',
    );
    console.log(
      'Both commands accept --primary "#RRGGBB" --secondary "#RRGGBB", --logo, --accent, --description and --dry-run. See docs/rebranding.md.',
    );
    return;
  }
  if (check && Object.keys(values).length !== 1) throw new Error('Use the branding check by itself.');
  if (rebrand && ['id', 'author', 'repo', 'source'].some((k) => values[k] !== undefined))
    throw new Error('Rebranding preserves the product identity. Use setup only for a new product.');
  const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
  const pkg = json('package.json');
  const lock = json('package-lock.json');
  const config = json('app.config.json');
  const previousScheme = config.scheme;
  let html = readFileSync('index.html', 'utf8');
  const files = new Map();
  if (!check) {
    if (!rebrand) {
      if (values.name) values.scheme ??= schemeFromName(values.name);
      await askForIdentity(values);
      validate(values);
      const { name, id, scheme, repo, author, source } = values;
      if (repo === config.repository || id === config.id || scheme === config.scheme)
        throw new Error('Choose a unique repository, app ID and scheme for your derived product.');
      Object.assign(pkg, {
        name: name.toLowerCase().replace(/[- ]+/g, '-'),
        description: name + ' desktop application',
        version: '0.1.0',
        author: { name: author, email: repo.split('/')[0] + '@users.noreply.github.com' },
        repository: { type: 'git', url: 'https://github.com/' + repo + '.git' },
      });
      Object.assign(config, {
        id,
        scheme,
        repository: repo,
        profileName: '',
        updateBase: '',
        starterRevision: source ?? '',
      });
      lock.name = lock.packages[''].name = pkg.name;
      lock.version = lock.packages[''].version = pkg.version;
    } else {
      // Older rebrands kept the first product name as the profile directory
      // and left its scheme behind. Preserve unrelated custom schemes.
      const followsName = [pkg.productName, config.profileName].some(
        (name) => name && previousScheme === schemeFromName(name),
      );
      config.scheme =
        values.scheme ?? (values.name && followsName ? schemeFromName(values.name) : previousScheme);
      if (values.name && values.name !== pkg.productName) {
        config.profileName ||= pkg.productName;
        if (pkg.description === pkg.productName + ' desktop application')
          pkg.description = values.name + ' desktop application';
      }
    }
    pkg.productName = values.name ?? pkg.productName;
    pkg.description = description ?? pkg.description;
    if (primary !== undefined && accent !== undefined)
      throw new Error('Choose either --primary or an --accent preset.');
    // Convert an older product's preset on the next rebrand.
    const preset = accent ?? (config.primaryColor === undefined ? config.defaultAccent : undefined);
    if (preset !== undefined && !Object.hasOwn(accents, preset))
      throw new Error('Choose an accent from ' + Object.keys(accents).join(', '));
    config.primaryColor = primary ?? (preset ? accents[preset] : config.primaryColor);
    config.secondaryColor = secondary ?? config.secondaryColor ?? '#f1f2f4';
    delete config.defaultAccent;
    html = html.replace(/<title>.*?<\/title>/, '<title>' + pkg.productName + '</title>');
    for (const [path, obj] of [
      ['package.json', pkg],
      ['package-lock.json', lock],
      ['app.config.json', config],
    ])
      files.set(path, JSON.stringify(obj, null, 2) + '\n');
    files.set('index.html', html);
  }
  checkMetadata(pkg, lock, config, html);
  if (!check) {
    console.log(pkg.productName + ' · ' + config.id);
    console.log('Primary ' + config.primaryColor + ' · Secondary ' + config.secondaryColor);
    if (previousScheme !== config.scheme) {
      console.log(previousScheme + '://settings → ' + config.scheme + '://settings');
      console.log('Rebuild and register the new scheme. Existing OS registrations stay unchanged.');
    } else {
      console.log('Keeping ' + config.scheme + '://settings');
    }
  }
  if (logo !== undefined && !/\.svg$/i.test(logo)) throw new Error('Supply a local .svg file.');
  const mark = readFileSync(logo ?? 'assets/mark.svg');
  if (logo) files.set('assets/mark.svg', mark);
  for (const [name, bytes] of renderIcons(mark)) files.set(name, bytes);
  apply(files, values['dry-run'], check);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await setup();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
