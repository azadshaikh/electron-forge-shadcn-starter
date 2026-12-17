import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import config from '../app.config.json' with { type: 'json' };

const { values } = parseArgs({
  options: { fetch: { type: 'boolean' }, from: { type: 'string' }, json: { type: 'boolean' } },
});
const url = 'https://github.com/azadshaikh/electron-forge-shadcn-starter.git';
const ref = 'refs/remotes/forge-starter/main';
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const source = values.from || config.starterRevision;
try {
  if (!source || !/^[0-9a-f]{40}$/.test(source))
    throw new Error(
      'Supply --from with the last reviewed starter SHA, or set starterRevision in app.config.json.',
    );
  if (values.fetch) git('fetch', '--no-tags', '--no-recurse-submodules', url, 'refs/heads/main:' + ref);
  const tip = git('rev-parse', '--verify', ref + '^{commit}');
  git('merge-base', '--is-ancestor', source, tip);
  const pending = git('rev-list', '--reverse', '--topo-order', source + '..' + tip)
    .split('\n')
    .filter(Boolean)
    .map((sha) => ({
      sha,
      subject: git('show', '-s', '--format=%s', sha),
      files: git('diff-tree', '--root', '-r', '-m', '--no-commit-id', '--name-only', sha)
        .split('\n')
        .filter(Boolean),
    }));
  if (values.json) console.log(JSON.stringify({ source, tip, pending }, null, 2));
  else {
    console.log(source.slice(0, 12) + '..' + tip.slice(0, 12) + ' · ' + pending.length + ' pending');
    for (const item of pending) console.log(item.sha.slice(0, 12), item.subject);
  }
} catch (error) {
  console.error(
    error.status === undefined
      ? error.message
      : 'Cannot verify starter history. Check the revision, fetch the starter and confirm ancestry before advancing.',
  );
  process.exitCode = 1;
}
