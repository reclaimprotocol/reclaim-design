#!/usr/bin/env node
/**
 * Packs the package and installs the tarball into each project under
 * tests/consumers, then builds it. Catches what unit tests can't: bundler
 * handling of the CSS, server-side imports, and the exports map.
 */
import {execFileSync} from 'node:child_process';
import {cp, mkdtemp, readdir, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const run = (command, args, cwd) =>
  execFileSync(command, args, {cwd, stdio: 'inherit', env: process.env});
const only = process.argv.slice(2);

const work = await mkdtemp(join(tmpdir(), 'reclaim-design-consumers-'));
try {
  run('npm', ['pack', '--pack-destination', work], root);
  const tarball = join(
    work,
    (await readdir(work)).find(file => file.endsWith('.tgz')),
  );
  for (const name of await readdir(join(root, 'tests', 'consumers'))) {
    if (only.length && !only.includes(name)) {
      continue;
    }
    const project = join(work, name);
    await cp(join(root, 'tests', 'consumers', name), project, {
      recursive: true,
    });
    console.log(`\n▶ ${name}`);
    run('npm', ['install', '--no-audit', '--no-fund', tarball], project);
    run('npm', ['run', 'build'], project);
    if (name === 'vite') {
      const assets = join(project, 'dist', 'assets');
      const css = await Promise.all(
        (await readdir(assets))
          .filter(file => file.endsWith('.css'))
          .map(file => readFile(join(assets, file), 'utf8')),
      );
      for (const utility of ['.bg-rc-surface-panel', '.p-rc-200']) {
        if (!css.some(text => text.includes(utility))) {
          throw new Error(`Tailwind did not generate ${utility}.`);
        }
      }
    }
  }
} finally {
  await rm(work, {recursive: true, force: true});
}
