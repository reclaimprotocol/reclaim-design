import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import test from 'node:test';

const manifest = JSON.parse(await readFile('package.json', 'utf8'));

test('one public package exposes isolated web entry points', () => {
  assert.equal(manifest.name, '@reclaimprotocol/design');
  for (const subpath of [
    '.',
    './behaviors',
    './elements',
    './icons',
    './brand',
    './tokens',
    './tokens.css',
    './fonts.css',
    './css',
    './tailwind.css',
  ]) {
    assert.ok(manifest.exports[subpath], `Missing export ${subpath}`);
  }
  for (const entry of Object.values(manifest.exports)) {
    const paths = typeof entry === 'string' ? [entry] : Object.values(entry);
    assert.ok(
      paths.every(path => path.startsWith('./dist/')),
      `Source export found: ${paths.join(', ')}`,
    );
  }
  assert.deepEqual(manifest.files, [
    'README.md',
    'DESIGN.md',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'dist',
    'vendor/oat/LICENSE.oat',
    'vendor/oat/VENDOR.md',
  ]);
});

test('the brand entry packages the approved identity artwork', async () => {
  const files = await readdir('dist/tokens/assets/brand/identity');
  assert.equal(files.filter(file => file.endsWith('.png')).length, 16);
  const source = await readFile('dist/brand/index.js', 'utf8');
  assert.match(source, /reclaimLogos/);
  assert.match(source, /mark-blue-transparent\.png/);
});

test('framework runtimes stay outside the SDK and CSS is side-effectful', () => {
  assert.equal(manifest.peerDependencies, undefined);
  assert.equal(manifest.peerDependenciesMeta, undefined);
  assert.ok(manifest.sideEffects.includes('./dist/**/*.css'));
  assert.ok(manifest.sideEffects.includes('./dist/oat/js/**/*.js'));
  assert.equal(manifest.exports['./react'], undefined);
  assert.equal(manifest.exports['./charts'], undefined);
  assert.equal(manifest.exports['./image-editor'], undefined);
});

test('releases install over HTTPS from a pinned version', () => {
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(
    manifest.repository.url,
    'git+https://github.com/reclaimprotocol/reclaim-design.git',
  );
});

test('the CSS entry is one flat file that every bundler reads the same way', async () => {
  const css = await readFile('dist/css/index.css', 'utf8');
  assert.doesNotMatch(css, /@import/);
  assert.match(
    css,
    /@layer oat, rc-reset, rc-tokens, rc-base, rc-components, rc-effects, rc-utilities;/,
  );
  // Tailwind's PostCSS plugin rejects any `@layer base|components|utilities`.
  assert.doesNotMatch(css, /@layer (base|components|utilities)\b/);
  assert.match(css, /@layer oat-base/);
});

test('every stylesheet entry declares the same layer order first', async () => {
  const order =
    '@layer oat, rc-reset, rc-tokens, rc-base, rc-components, rc-effects, rc-utilities;';
  for (const file of [
    'dist/tokens/css/tokens.css',
    'dist/css/index.css',
    'dist/css/base.css',
    'dist/css/components.css',
    'dist/css/effects.css',
    'dist/css/utilities.css',
    'dist/oat/index.css',
  ]) {
    const css = await readFile(file, 'utf8');
    const firstRule = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    assert.ok(firstRule.startsWith(order), `${file} must start with ${order}`);
  }
  const tokens = await readFile('dist/tokens/css/tokens.css', 'utf8');
  assert.match(tokens, /@layer rc-tokens \{\n:root \{/);
});

test('the package leaves the root font size and rem units alone', async () => {
  const css = await readFile('dist/css/index.css', 'utf8');
  const html = css.match(/:where\(html\) \{[^}]*\}/)[0];
  assert.doesNotMatch(html, /font-size/);
  const outsideMedia = css
    .split('\n')
    .filter(line => !/@(media|container)/.test(line));
  assert.deepEqual(
    outsideMedia.filter(line => /\d(rem)\b/.test(line)),
    [],
    'sizes outside media queries are in px',
  );
});

test('fonts ship with their licence and GnuMICR never ships', async () => {
  const fonts = await readdir('dist/fonts/files');
  assert.equal(fonts.filter(file => file.endsWith('.woff2')).length, 8);
  assert.ok(fonts.includes('OFL-sans.txt') && fonts.includes('OFL-mono.txt'));
  const assets = await readdir('dist/tokens/assets');
  assert.equal(
    assets.some(file => file.startsWith('GnuMICR')),
    false,
  );
});

test('the Tailwind theme maps tokens to live variables', async () => {
  const css = await readFile('dist/tailwind.css', 'utf8');
  assert.match(css, /@theme inline \{/);
  assert.match(
    css,
    /--color-rc-surface-panel: var\(--rc-color-surface-panel\);/,
  );
  assert.match(css, /--spacing-rc-200: var\(--rc-space-200\);/);
});

test('the repository root is directly installable from Git', () => {
  assert.equal(manifest.name, '@reclaimprotocol/design');
  assert.deepEqual(manifest.workspaces, ['apps/*']);
  assert.match(manifest.scripts.prepare, /build:sdk/);
});

test('the wordmark asset uses currentColor', async () => {
  const svg = await readFile('dist/tokens/assets/wordmark.svg', 'utf8');
  assert.match(svg, /fill="currentColor"/);
});
