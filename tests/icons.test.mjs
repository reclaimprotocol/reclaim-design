import assert from 'node:assert/strict';
import test from 'node:test';
import {icon, iconParts, icons, iconSvg} from '../dist/icons/index.js';

test('icons are decorative by default', () => {
  assert.match(icons.copy, /aria-hidden="true"/);
  assert.match(icons.copy, /stroke-width="1.5"/);
});

test('labeled icons expose an accessible image', () => {
  const labeled = icon('shieldCheck', 'Proof & "claim"');
  assert.match(labeled, /role="img"/);
  assert.match(labeled, /Proof &amp; &quot;claim&quot;/);
  assert.doesNotMatch(labeled, /aria-hidden/);
});

test('unknown icons fail loudly', () => {
  assert.throws(() => icon('missing'), /Unknown Reclaim icon/);
});

test('console icons use the shared stroke API', () => {
  for (const name of [
    'grid',
    'activity',
    'cube',
    'apps',
    'link',
    'users',
    'card',
    'sliders',
    'terminal',
    'book',
    'externalLink',
    'upDown',
    'chevronDown',
    'chevronUp',
    'plus',
    'pencil',
    'logout',
    'globe',
    'barChart',
    'flag',
    'inbox',
    'more',
    'sparkle',
    'warning',
  ]) {
    assert.match(icon(name), /stroke-width="1.5"/, name);
  }
});

test('icon parts rebuild the same SVG in any renderer', () => {
  const {viewBox, body, attributes} = iconParts('check');
  assert.equal(viewBox, '0 0 24 24');
  assert.equal(body, '<path d="M4 12l5 5L20 6"/>');
  assert.equal(attributes['aria-hidden'], 'true');
  assert.equal(attributes['stroke-width'], '1.5');
  assert.equal(attributes.viewBox, undefined);
});

test('iconSvg escapes classes and labels and can size the icon', () => {
  const svg = iconSvg('copy', {
    class: 'a" onload="x',
    label: 'Copy <id>',
    size: 20,
  });
  assert.match(svg, /^<svg viewBox="0 0 24 24" /);
  assert.match(svg, /class="a&quot; onload=&quot;x"/);
  assert.match(svg, /aria-label="Copy &lt;id&gt;"/);
  assert.match(svg, /role="img"/);
  assert.match(svg, /width="20px" height="20px"/);
  assert.doesNotMatch(svg, /aria-hidden/);
  assert.match(iconSvg('copy'), /aria-hidden="true"/);
});
