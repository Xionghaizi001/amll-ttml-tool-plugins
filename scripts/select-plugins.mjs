import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function selectPlugins(names, {
  tag, plugin, paths,
  readLockfile = name => readFileSync(`plugins/${name}/pnpm-lock.yaml`, 'utf8'),
} = {}) {
  if (tag || plugin) {
    const match = tag?.match(/^([a-z0-9-]+)\/v([^/]+)$/);
    if (tag && !match) throw new Error(`Invalid release tag: ${tag}`);
    const name = match?.[1] ?? plugin;
    if (!names.includes(name)) throw new Error(`Unknown plugin: ${name}`);
    return [name];
  }
  if (!paths) return names;
  const vendorChanges = new Set(paths.filter(path => /^vendor\/[^/]+\.tgz$/.test(path)));
  return names.filter(name => {
    if (paths.some(path => path.startsWith(`plugins/${name}/`))) return true;
    if (!vendorChanges.size) return false;
    const lockfile = readLockfile(name);
    const references = lockfile.match(/(?<=file:\.\.\/\.\.\/)vendor\/[^/\s"'(),:}]+\.tgz(?=[\s"'(),:}]|$)/g);
    return references?.some(path => vendorChanges.has(path));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const names = readdirSync('plugins', { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  const tag = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : undefined;
  let paths;
  if (!tag && process.env.GITHUB_EVENT_NAME !== 'workflow_dispatch') {
    let base = event.pull_request?.base.sha ?? event.before;
    const head = event.pull_request?.head.sha ?? process.env.GITHUB_SHA;
    if (event.pull_request) {
      base = execFileSync('git', ['merge-base', base, head], { encoding: 'utf8' }).trim();
    } else if (/^0+$/.test(base)) {
      base = undefined;
      const defaultBranch = event.repository.default_branch;
      if (event.ref !== `refs/heads/${defaultBranch}`) {
        const result = spawnSync('git', ['merge-base', `origin/${defaultBranch}`, head], { encoding: 'utf8' });
        if (result.status === 0) base = result.stdout.trim();
        else if (result.status !== 1) throw result.error ?? new Error(result.stderr);
      }
    }
    if (base) {
      paths = execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', base, head], { encoding: 'utf8' })
        .split('\0').filter(Boolean);
    }
  }
  const selected = selectPlugins(names, { tag, plugin: event.inputs?.plugin, paths });
  if (tag) {
    const pkg = JSON.parse(readFileSync(`plugins/${selected[0]}/package.json`, 'utf8'));
    if (tag !== `${selected[0]}/v${pkg.version}`) throw new Error('Tag and package version differ');
  }
  appendFileSync(process.env.GITHUB_OUTPUT, `plugins=${JSON.stringify(selected)}\n`);
}
