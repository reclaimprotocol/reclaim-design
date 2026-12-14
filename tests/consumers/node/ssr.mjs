// Every JavaScript entry must import on a server with no DOM (SSR, Kita,
// htmx partials rendered by Node).
const entries = [
  '@reclaimprotocol/design',
  '@reclaimprotocol/design/behaviors',
  '@reclaimprotocol/design/behaviors/core',
  '@reclaimprotocol/design/elements',
  '@reclaimprotocol/design/icons',
  '@reclaimprotocol/design/tokens',
];
for (const entry of entries) {
  await import(entry);
}
const {defineReclaimElements} =
  await import('@reclaimprotocol/design/elements');
defineReclaimElements();
const {iconSvg} = await import('@reclaimprotocol/design/icons');
if (!iconSvg('check').startsWith('<svg ')) {
  throw new Error('iconSvg did not render');
}
console.log(`Imported ${entries.length} entries without a DOM.`);
