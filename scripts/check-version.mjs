#!/usr/bin/env node
/**
 * Fails a pull request that changes what the package ships without bumping
 * package.json's version and adding a CHANGELOG.md section for it. Run with
 * the base ref, e.g. `node scripts/check-version.mjs origin/main`.
 */
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {releaseNotes} from './release-notes.mjs';

const SHIPPED = [
  'src/',
  'tokens/',
  'assets/brand/',
  'scripts/build-design-package.mjs',
  'scripts/build-tokens.mjs',
  'package.json',
  'tsconfig.json',
];

const base = process.argv[2] ?? 'origin/main';
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'});
const changed = git('diff', '--name-only', `${base}...HEAD`)
  .split('\n')
  .filter(Boolean);
const ships = changed.filter(file =>
  SHIPPED.some(prefix => file === prefix || file.startsWith(prefix)),
);
const before = JSON.parse(git('show', `${base}:package.json`)).version;
const {version} = JSON.parse(await readFile('package.json', 'utf8'));

if (!ships.length) {
  console.log('No shipped files changed; no version bump needed.');
} else if (version === before) {
  console.error(
    `These shipped files changed but package.json is still ${version}:\n  ${ships.join('\n  ')}\nBump the version (semver; while 0.x, a breaking change bumps the minor) and add a CHANGELOG.md section.`,
  );
  process.exit(1);
} else if (!releaseNotes(await readFile('CHANGELOG.md', 'utf8'), version)) {
  console.error(`CHANGELOG.md has no "## ${version}" section.`);
  process.exit(1);
} else {
  console.log(`Version ${before} → ${version}, with changelog.`);
}
