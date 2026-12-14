# Integrate the design system

Recipes for common stacks. Every recipe installs the same package and renders
the same documented markup; only the wiring differs. Replace `0.1.1` with the
version you pin.

```sh
npm install https://github.com/reclaimprotocol/reclaim-design/releases/download/v0.1.1/reclaimprotocol-design-0.1.1.tgz
```

## Cascade layers

The stylesheet declares this order, and every Reclaim rule lives in one of these
layers:

```css
@layer oat, rc-reset, rc-tokens, rc-base, rc-components, rc-effects, rc-utilities;
```

Unlayered CSS beats any layer, so an application's ordinary stylesheet always
wins. Put your own layers after `rc-utilities`. Don't override a private custom
property (`--_*`); use the public one the component documents, or ask for one.

## Vite (vanilla, React, Vue, Svelte)

```ts
// main.ts
import '@reclaimprotocol/design/tokens.css';
import '@reclaimprotocol/design/fonts.css';
import '@reclaimprotocol/design/css';
import './app.css';

import {initReclaimBehaviors} from '@reclaimprotocol/design/behaviors';
import {defineReclaimElements} from '@reclaimprotocol/design/elements';

defineReclaimElements();
initReclaimBehaviors(document);
```

Vue treats unknown tags as components. Tell it the `rc-` and `ot-` elements are
custom elements:

```ts
// vite.config.ts
vue({
  template: {
    compilerOptions: {isCustomElement: tag => /^(rc|ot)-/.test(tag)},
  },
});
```

## Next.js

Import the CSS in the root layout and start the behaviors in a client component.
Inline the early theme script so dark pages don't flash light.

```tsx
// app/layout.tsx
import '@reclaimprotocol/design/tokens.css';
import '@reclaimprotocol/design/css';
import {themeInitScript} from '@reclaimprotocol/design/behaviors';
import {ReclaimBehaviors} from './reclaim-behaviors';

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html: themeInitScript()}} />
      </head>
      <body>
        <ReclaimBehaviors />
        <div className="rc-surface" data-theme-root>
          {children}
        </div>
      </body>
    </html>
  );
}
```

```tsx
// app/reclaim-behaviors.tsx
'use client';
import {useEffect} from 'react';
import {initReclaimBehaviors} from '@reclaimprotocol/design/behaviors';

export function ReclaimBehaviors() {
  useEffect(() => initReclaimBehaviors(document).destroy, []);
  return null;
}
```

If next-themes owns the theme, pass `{theme: false}` and give next-themes
`attribute={['class', 'data-theme']}`: the tokens follow either attribute. Use
`next/font` instead of `fonts.css` if you prefer, and point the font tokens at
it:

```css
html:root {
  --rc-font-family-sans: var(--font-sans), 'IBM Plex Sans', sans-serif;
  --rc-font-family-mono: var(--font-mono), 'IBM Plex Mono', monospace;
}
```

Reference brand images from `public/` (copy them from
`@reclaimprotocol/design/assets/brand/identity/`) rather than importing the
PNGs: a static image import makes Next.js run its image pipeline during the
build.

## Tailwind CSS 4

Import Tailwind first, then the Reclaim CSS and the theme bridge:

```css
@import 'tailwindcss';
@import '@reclaimprotocol/design/tokens.css';
@import '@reclaimprotocol/design/css';
@import '@reclaimprotocol/design/tailwind.css';
```

The bridge maps tokens to utilities that read the live variables, so they follow
the theme: `bg-rc-surface-panel`, `text-rc-text-secondary`,
`border-rc-border-default`, `font-rc-mono`, `text-rc-body`, `p-rc-200`,
`rounded-rc-control`.

Tailwind's layers (`theme, base, components, utilities`) come first, so Reclaim
components beat Tailwind utilities on the same element. Style an `rc-` component
through its `data-` attributes and public custom properties, not by stacking
utilities on it.

## Tailwind CSS 3

Tailwind 3 has no CSS-first theme, so map the tokens in the config:

```js
// tailwind.config.js
export default {
  theme: {
    extend: {
      colors: {
        canvas: 'var(--rc-color-surface-canvas)',
        panel: 'var(--rc-color-surface-panel)',
        ink: 'var(--rc-color-text-primary)',
        accent: 'var(--rc-color-action-primary)',
      },
      fontFamily: {
        sans: 'var(--rc-font-family-sans)',
        mono: 'var(--rc-font-family-mono)',
      },
    },
  },
};
```

Wrap Tailwind's preflight in a layer below the Reclaim layers, so its resets
don't override components:

```css
@layer tw-base, oat, rc-reset, rc-tokens, rc-base, rc-components, rc-effects, rc-utilities;
@layer tw-base {
  @tailwind base;
}
@tailwind components;
@tailwind utilities;
```

## HTMX and KitaJS

Render the markup on the server and start the behaviors once in the client
bundle. Swapped fragments are enhanced automatically; there is no need to
destroy and restart after `htmx:afterSettle`.

```tsx
// Layout.tsx (KitaJS)
import {themeInitScript} from '@reclaimprotocol/design/behaviors';
import {iconSvg} from '@reclaimprotocol/design/icons';

export const Layout = ({children}: {children: JSX.Element}) => (
  <html lang="en">
    <head>
      <script>{themeInitScript({followSystem: true})}</script>
    </head>
    <body>
      <div class="rc-app-shell" data-theme-root>
        <button class="rc-button" data-theme-toggle data-icon-only>
          {iconSvg('moon')}
        </button>
        {children}
      </div>
    </body>
  </html>
);
```

A dialog the server renders `open` is upgraded to a modal and focuses its first
field.

## Plain HTML

```html
<link rel="stylesheet" href="/vendor/reclaim/tokens/css/tokens.css" />
<link rel="stylesheet" href="/vendor/reclaim/css/index.css" />
<script type="module">
  import {initReclaimBehaviors} from '/vendor/reclaim/behaviors/index.js';
  initReclaimBehaviors(document);
</script>
```

Copy `node_modules/@reclaimprotocol/design/dist` to `/vendor/reclaim`.

## Spacing scale

Use the `--rc-space-NNN` tokens, where `100` is 8px:

| Token            | Value |
| ---------------- | ----- |
| `--rc-space-025` | 2px   |
| `--rc-space-050` | 4px   |
| `--rc-space-100` | 8px   |
| `--rc-space-125` | 10px  |
| `--rc-space-150` | 12px  |
| `--rc-space-175` | 14px  |
| `--rc-space-200` | 16px  |
| `--rc-space-225` | 18px  |
| `--rc-space-250` | 20px  |
| `--rc-space-300` | 24px  |
| `--rc-space-400` | 32px  |
| `--rc-space-500` | 48px  |
| `--rc-space-600` | 64px  |

The short names `--rc-space-1` to `--rc-space-5` (4, 8, 12, 16 and 24px) are
older aliases. Don't use a step that isn't listed; an undefined custom property
silently computes to nothing.

## Background effects

`.rc-ambient` adds the corner glows, drifting blobs and sparkles behind a
surface. It is CSS only, decorative, and still under reduced motion:

```html
<div class="rc-surface">
  <div class="rc-ambient" aria-hidden="true">
    <span class="rc-ambient__blob"></span>
    <span class="rc-ambient__blob"></span>
    <span class="rc-ambient__blob"></span>
    <span class="rc-ambient__blob"></span>
    <i class="rc-ambient__sparkle"></i>
    <!-- up to 12 sparkles -->
  </div>
  <div data-reclaim-guilloche aria-hidden="true"></div>
  …
</div>
```
