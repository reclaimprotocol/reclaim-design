import assert from 'node:assert/strict';
import test from 'node:test';
import {packageJsonShips} from './check-version.mjs';

const pkg = fields =>
  JSON.stringify({
    name: '@reclaimprotocol/design',
    version: '1.0.0',
    devDependencies: {vite: '^7.0.0'},
    ...fields,
  });

test('a development-only package.json change needs no release', () => {
  assert.equal(
    packageJsonShips(pkg(), pkg({devDependencies: {vite: '^8.0.0'}})),
    false,
  );
  assert.equal(
    packageJsonShips(
      pkg(),
      pkg({devEngines: {runtime: {name: 'node', version: '>=24'}}}),
    ),
    false,
  );
});

test('a change to a shipped package.json field needs a release', () => {
  assert.equal(
    packageJsonShips(pkg(), pkg({exports: {'.': './dist/index.js'}})),
    true,
  );
  assert.equal(packageJsonShips(pkg(), pkg({version: '1.0.1'})), true);
});
