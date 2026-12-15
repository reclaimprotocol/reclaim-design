# Reclaim Design

`@reclaimprotocol/design` is Reclaim Protocol's web design system for semantic
HTML, HTMX, server-rendered templates, and framework applications. The package
extends a pinned Oat foundation with Reclaim tokens, CSS, framework-neutral
behaviors, icons, assets, and custom elements for stateful composites.

The source is TypeScript at the repository root. Published applications consume
compiled ESM and declaration files from `dist`; they don't compile the SDK
source.

## Documentation

- Use [`DESIGN.md`](DESIGN.md) for visual rules, component composition, and
  agent-assisted product integration.
- Use [Install the package](#install-the-package) to add the package to an
  application, and [`docs/releasing.md`](docs/releasing.md) to release a
  version.

## Deploy the catalog

The catalog is bound to the `reclaim-design-catalog` Firebase project. Build and
deploy it from the repository root:

```sh
npm run deploy
```

Firebase Hosting publishes `apps/catalog/dist`. The configuration preserves SPA
navigation, disables caching for the HTML entry point, and caches hashed assets
immutably.

## Install the package

The package isn't on npm. Install it from GitHub in one of two ways. Both use
HTTPS, so they work without an SSH key, and both pin an exact version.
[CHANGELOG.md](CHANGELOG.md) lists every version and the migration for each
breaking change.

| Method                       | Use it when                                     | Build step on install            |
| ---------------------------- | ----------------------------------------------- | -------------------------------- |
| Release tarball (preferred)  | You want a released version                     | None, it's prebuilt              |
| Git at a tag or commit       | You need a commit that isn't released yet       | Runs `prepare`                   |
| Local checkout (development) | You're changing the package and an app together | Run `npm run build:sdk` yourself |

### Install a release tarball

Every version bump merged to `main` publishes a GitHub Release with the packed
package, `reclaimprotocol-design-<version>.tgz`. Install its URL:

```sh
npm install https://github.com/reclaimprotocol/reclaim-design/releases/download/v0.2.0/reclaimprotocol-design-0.2.0.tgz
```

```json
{
  "dependencies": {
    "@reclaimprotocol/design": "https://github.com/reclaimprotocol/reclaim-design/releases/download/v0.2.0/reclaimprotocol-design-0.2.0.tgz"
  }
}
```

The tarball needs no Git and no build step, and the lockfile records the HTTPS
URL with an integrity hash. pnpm, Yarn and Bun accept the same URL
(`pnpm add <url>`, `yarn add <url>`, `bun add <url>`). The
[releases page](https://github.com/reclaimprotocol/reclaim-design/releases)
lists every tarball.

### Install from Git at a tag or commit

Use the `git+https` URL with a tag or a full commit hash after `#`. A commit
hash can't move, so prefer it over a branch name:

```sh
# A released tag
npm install git+https://github.com/reclaimprotocol/reclaim-design.git#v0.2.0
# Any commit on GitHub, such as one on an open pull request
npm install git+https://github.com/reclaimprotocol/reclaim-design.git#<full-commit-hash>
```

```json
{
  "dependencies": {
    "@reclaimprotocol/design": "git+https://github.com/reclaimprotocol/reclaim-design.git#<full-commit-hash>"
  }
}
```

npm clones the repository, installs its dev dependencies and runs the `prepare`
script, which builds `dist`. That makes the install slower than the tarball and
needs a Node version that meets `engines`. npm downloads over HTTPS but writes
the source as `git+ssh://git@github.com/...` in `package-lock.json`; `npm ci`
still fetches a public repository over HTTPS, so CI needs no SSH key. Don't pin
a branch such as `#main`: the lockfile then holds whatever commit was current
when you installed.

### Link a local checkout

To work on the package and an application together, install the checkout's path:
`npm install ../reclaim-design`. Run `npm run build:sdk` in the checkout after
each change. Switch back to a release or commit before you merge the
application, because the path exists only on your machine.

### Upgrade to a new version

1. Read the version's section in [CHANGELOG.md](CHANGELOG.md) and apply every
   **Migration** note. While the version is 0.x, a minor bump (0.2 → 0.3) can
   break; a patch bump can't.
2. Change the version in the dependency URL, in both the tag and the file name
   for a tarball, or change the commit hash.
3. Run `npm install` and commit `package.json` and the lockfile together.
4. Build the application and check it in light and dark themes.

To make a release, see [docs/releasing.md](docs/releasing.md).

## Load the styles

Import tokens before component styles in your application's JavaScript or CSS
entry point:

```ts
import '@reclaimprotocol/design/tokens.css';
import '@reclaimprotocol/design/fonts.css'; // optional: self-hosted IBM Plex
import '@reclaimprotocol/design/css';
```

`/css` is one flat stylesheet: the pinned Oat foundation, Reclaim's token
bridge, components, interaction effects, and utilities, already inlined into
cascade layers so every bundler reads it the same way. The layer order is:

```css
@layer oat, rc-reset, rc-tokens, rc-base, rc-components, rc-effects, rc-utilities;
```

Unlayered application CSS beats every layer, so ordinary overrides just work. If
your own CSS lives in layers, declare them after `rc-utilities` (for example
`@layer oat, …, rc-utilities, app;`) and keep the Reclaim names in this order.

`/fonts.css` self-hosts IBM Plex Sans and Mono (latin, weights 400 to 700). Skip
it when the application already loads the fonts (next/font, Fontsource) and
point `--rc-font-family-sans` and `--rc-font-family-mono` at them.

You can import smaller style entry points when you manage the cascade yourself:

```ts
import '@reclaimprotocol/design/tokens.css';
import '@reclaimprotocol/design/css/base';
import '@reclaimprotocol/design/css/components';
import '@reclaimprotocol/design/css/effects';
import '@reclaimprotocol/design/css/utilities';
```

[docs/integration.md](docs/integration.md) has setup recipes for Vite, Next.js,
Tailwind CSS 3 and 4, HTMX and KitaJS, Vue, and plain HTML.

## Use semantic HTML, HTMX, or templates

Render normal HTML with the public `rc-` classes. JavaScript enhancement is
optional for static controls.

```html
<button class="rc-button" data-variant="primary">Verify claim</button>

<label class="rc-field">
  <span class="rc-field__label">Provider identifier</span>
  <input class="rc-input" name="provider" />
</label>
```

Initialize delegated behaviors once in the browser for dialogs, copy actions,
comboboxes, expansion controls, themes, pointer effects, and the guilloche:

```ts
import {initReclaimBehaviors} from '@reclaimprotocol/design/behaviors';

const reclaim = initReclaimBehaviors(document);

// Call this when your application is unmounted.
reclaim.destroy();
```

Behaviors delegate from the root and look up their targets when they need them,
so markup that HTMX, a client router or a framework swaps in later is enhanced
without another call. A replaced theme root takes the current theme, a replaced
guilloche host gets new rings, and a server-rendered `dialog.rc-dialog[open]`
becomes a real modal. Calling `initReclaimBehaviors` again on the same root
returns the running behaviors.

Turn off any controller you handle elsewhere:

```ts
initReclaimBehaviors(document, {theme: false, guilloche: false});
```

## Compose framework applications

The package is framework-agnostic by design: CSS, `rc-` classes, `data-`
attributes, DOM behaviors and custom elements. React, Vue, Svelte, HTMX, KitaJS
and plain HTML render the same documented markup. The application owns state,
routing, validation policy, and product-specific composition; the package owns
tokens, styling, accessibility contracts, and shared DOM behavior.

Every JavaScript entry point except the Oat runtime imports safely on a server,
so server rendering and server-side templates can share modules with the
browser. Only calling `initReclaimBehaviors()` or `defineReclaimElements()`
needs a DOM.

For tabs, render Oat's semantic element and load its browser runtime:

```html
<ot-tabs class="rc-tabs">
  <div role="tablist" aria-label="Account settings">
    <button role="tab" type="button" aria-selected="true">Profile</button>
    <button role="tab" type="button">Security</button>
  </div>
  <div role="tabpanel">Profile settings</div>
  <div role="tabpanel">Security settings</div>
</ot-tabs>
```

```ts
import '@reclaimprotocol/design/oat';
```

The Oat runtime is vendored unchanged and touches the DOM when imported, so load
it from a client entry point or a dynamic `import()`.

Reserve the `rc-` prefix for this package. Give application classes and custom
properties your own prefix, so a future package class can't collide.

## Prepare and edit local assets

Register Reclaim custom elements once at the browser boundary:

```ts
import {defineReclaimElements} from '@reclaimprotocol/design/elements';

defineReclaimElements();
```

Compose a native file input with the local asset element:

```html
<rc-local-asset-field accept="image/png,image/jpeg" max-size="5000000">
  <label class="rc-upload">
    <strong>Logo</strong>
    <span>Choose a PNG or JPEG image up to 5 MB.</span>
    <input type="file" />
  </label>
</rc-local-asset-field>

<rc-image-editor
  id="logo-editor"
  aspect-ratio="1"
  output-width="1600"
  fit="contain"
></rc-image-editor>
```

Set `field.prepare` when a file needs asynchronous local processing. Listen for
`reclaim:assetchange` to receive the prepared local URL, then set
`editor.source` and call `editor.open()`. The editor emits `reclaim:imageapply`
with the PNG data URL. See [`docs/local-assets.md`](docs/local-assets.md) for
the complete event and property examples.

## Use tokens in TypeScript

```ts
import {
  coreTokens,
  cssVariable,
  themes,
  type TokenPath,
} from '@reclaimprotocol/design/tokens';

const token: TokenPath = 'color.action.primary';
const customProperty = cssVariable(token);
const darkPrimary = themes.dark[token];
```

Prefer CSS custom properties in UI code. Typed values are useful for tooling,
data visualization, and integrations that can't read CSS.

## Use icons

The icon entry works in every runtime. `iconSvg` returns an HTML string for
templates, HTMX partials and `innerHTML`:

```ts
import {iconSvg} from '@reclaimprotocol/design/icons';

iconSvg('shieldCheck', {label: 'Verified', class: 'status-icon', size: 16});
```

`iconParts` returns the pieces for renderers that build the `<svg>` element
themselves, such as JSX or Vue. Keep the `<svg>` a direct child of the button or
link: component styles select `.rc-button > svg`.

```tsx
import {iconParts, type ReclaimIconName} from '@reclaimprotocol/design/icons';

export function Icon({name}: {name: ReclaimIconName}) {
  const {viewBox, body, attributes} = iconParts(name);
  return (
    <svg
      {...attributes}
      viewBox={viewBox}
      dangerouslySetInnerHTML={{__html: body}}
    />
  );
}
```

`icon(name, label)` and the `icons` map still return the raw SVG strings.

## Use Reclaim identity assets

Approved transparent marks, color tiles, wordmarks, and lockups are available
from the isolated brand entry point. Importing this registry lets a bundler copy
the approved identity set into the application build.

```ts
import {reclaimLogos} from '@reclaimprotocol/design/brand';

const blueMark = reclaimLogos.find(logo => logo.id === 'blue-transparent');
```

Each entry contains a stable `id`, a human-readable `label`, and a bundled image
`src`. Use the label in asset pickers and use the source in an image element or
canvas renderer.

## Use custom elements

Register the custom elements once in the browser:

```ts
import {defineReclaimElements} from '@reclaimprotocol/design/elements';

defineReclaimElements();
```

Importing the entry is safe on a server; `defineReclaimElements()` does nothing
there. The optional vendored Oat runtime is browser-only:

```ts
await import('@reclaimprotocol/design/oat');
```

## Select a theme

Set `data-theme` on the nearest theme boundary, or mark the boundary with
`data-theme-root` and let the theme controller manage it:

```html
<main class="rc-surface" data-theme-root>
  <button class="rc-button" data-theme-toggle data-icon-only type="button">
    …
  </button>
</main>
```

The controller (part of `initReclaimBehaviors`, or `createThemeController`)
remembers the choice in `localStorage` under `reclaim-theme`, can follow the
system theme until someone picks one (pass `followSystem: false` to start light
instead), sets `color-scheme`, and dispatches a bubbling `reclaim:themechange`
event with `detail.theme`. With `attribute: 'class'` or `'both'` it writes a
`dark` or `light` class instead of, or as well as, `data-theme`, which suits
next-themes and Tailwind's `dark:` variant; the tokens respond to either.

Avoid a light flash before the bundle loads by inlining the early theme script
in `<head>`, with the same options:

```ts
import {themeInitScript} from '@reclaimprotocol/design/behaviors';

const head = `<script>${themeInitScript()}</script>`;
```

## Preserve tree shaking

Import the narrowest entry point that matches your runtime:

```ts
import {createDialogController} from '@reclaimprotocol/design/behaviors';
import {defineReclaimElements} from '@reclaimprotocol/design/elements';
```

Don't import files from `@reclaimprotocol/design/dist` directly. The package's
public export map provides stable entry points, generated declarations, and
separate ESM modules. CSS and browser registration modules are intentionally
marked as side effects; other modules use named exports for tree shaking.

## Configure TypeScript and Vite

Vite projects should use bundler module resolution and include Vite's ambient
asset declarations:

```json
{
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "Bundler"
  }
}
```

Add this file when the project doesn't already contain it:

```ts
// src/vite-env.d.ts
/// <reference types="vite/client" />
```

The package publishes explicit declaration targets for `/css`, `/tokens.css`,
and the other stylesheet exports. Current TypeScript versions can therefore
resolve package CSS imports through the export map. Vite's declaration remains
necessary for local imports such as `./app.css`.

For a bundler that doesn't provide CSS declarations, add a project declaration:

```ts
// src/assets.d.ts
declare module '*.css';
```

### Fix stale CSS import diagnostics

If VS Code reports error `TS2882` for a package stylesheet:

1. Confirm that the installed package is current with
   `npm ls @reclaimprotocol/design`.
2. Reinstall dependencies if the package's `exports` map is stale.
3. Run your project's TypeScript check outside the editor.
4. In VS Code, run **TypeScript: Select TypeScript Version**, select the
   workspace version, and then run **TypeScript: Restart TS Server**.
5. For a local repository checkout, build the SDK with `npm run build:sdk`
   before opening the consumer.

Don't work around package CSS errors by importing private `dist` files. Report
an unresolved public entry point as a package issue instead.

## Build the package from source

Developing in this repository needs Node `^20.19.0 || ^22.13.0 || >=24`, which
`devEngines` in `package.json` enforces for Vite 8 and ESLint 10. Applications
that install the package need only Node 20 or later (`engines`).

From the repository root, run:

```sh
npm install
npm run tokens:build
npm run build:sdk
```

The build performs these operations:

1. Cleans the package `dist` directory.
2. Compiles TypeScript to ESM JavaScript.
3. Generates `.d.ts` declarations and declaration maps.
4. Copies CSS, token styles, fonts, images, and vendored Oat assets.

Run the complete verification suite before publishing:

```sh
npm run verify:full
```

## Public entry points

| Entry point                              | Purpose                                   | Runtime          |
| ---------------------------------------- | ----------------------------------------- | ---------------- |
| `@reclaimprotocol/design`                | Behaviors and icons barrel                | Any ESM runtime¹ |
| `@reclaimprotocol/design/behaviors`      | Progressive DOM enhancement, theme script | Any ESM runtime¹ |
| `@reclaimprotocol/design/behaviors/core` | DOM-free behavior helpers                 | Any ESM runtime  |
| `@reclaimprotocol/design/elements`       | Custom elements and registration          | Any ESM runtime¹ |
| `@reclaimprotocol/design/icons`          | SVG icons as strings or parts             | Any ESM runtime  |
| `@reclaimprotocol/design/brand`          | Approved identity assets                  | Bundler          |
| `@reclaimprotocol/design/tokens`         | Typed token values                        | Any ESM runtime  |
| `@reclaimprotocol/design/tokens.css`     | Token variables and themes                | CSS bundler      |
| `@reclaimprotocol/design/fonts.css`      | Self-hosted IBM Plex Sans and Mono        | CSS bundler      |
| `@reclaimprotocol/design/css`            | Complete component stylesheet             | CSS bundler      |
| `@reclaimprotocol/design/css/base`       | Base layer only                           | CSS bundler      |
| `@reclaimprotocol/design/css/components` | Components layer only                     | CSS bundler      |
| `@reclaimprotocol/design/css/effects`    | Effects layer only                        | CSS bundler      |
| `@reclaimprotocol/design/css/utilities`  | Utilities layer only                      | CSS bundler      |
| `@reclaimprotocol/design/tailwind.css`   | Tailwind CSS v4 theme for the tokens      | Tailwind v4      |
| `@reclaimprotocol/design/oat`            | Optional Oat runtime                      | Browser only     |
| `@reclaimprotocol/design/oat.css`        | Oat's stylesheet alone                    | CSS bundler      |
| `@reclaimprotocol/design/assets/*`       | Brand images (`brand/identity/*.png`, …)  | Bundler          |

¹ Imports anywhere; the controllers and `defineReclaimElements()` act only in a
browser.

## Licensing

The package is MIT. IBM Plex is under the SIL Open Font License 1.1, included
next to the font files. Oat's MIT license and provenance records are included
too. GnuMICR is GPL and development-only, so the package never contains it; read
`THIRD_PARTY_NOTICES.md` before using it elsewhere.
