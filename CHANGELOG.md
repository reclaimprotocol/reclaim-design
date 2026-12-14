# Changelog

Every version merged to `main` is released as `v<version>` with an installable
tarball. While the version is 0.x, a minor bump (0.1 → 0.2) can break; each
breaking change lists its migration.

## 0.2.0

Breaking. Each change has a migration note. Package components look the same as
in 0.1.1; what changes is how the package affects the rest of the page.

### The root font size is the browser's again

0.1.x set `html { font-size: 12.5px }`, which shrank every `rem` in the
application to 78% and overrode the reader's browser font setting. The root now
keeps the browser default (usually 16px). Body text is still 12.5px, set on
`body`, and every package size that was in rem (including Oat's) is now the same
value in px, so components don't move.

**Migration:** anything the application sizes in `rem` grows by 28%, which is
usually what you want. To keep a size exactly, multiply it by 0.78125 or convert
it to px at 12.5px per rem (`1rem` → `12.5px`). Tailwind's rem-based utilities
return to their standard sizes. Don't set `html { font-size: 12.5px }` back: it
overrides readers who chose a larger default.

### Tokens live in the `rc-tokens` layer

`tokens.css` used to declare `--rc-*` variables outside any layer, so it beat
token overrides an application wrote inside its own layer. The variables now
live in `@layer rc-tokens`, and every stylesheet entry (`tokens.css`, `css`,
`css/*`, `oat.css`) starts by declaring the layer order, so the order no longer
depends on which file a bundler meets first.

**Migration:** none for unlayered overrides. Overrides inside your own layer now
take effect. If you declare a layer order yourself, keep the Reclaim names in
order and put yours after them:
`@layer oat, rc-reset, rc-tokens, rc-base, rc-components, rc-effects, rc-utilities, app;`

### `hidden` always hides

`[hidden]` now wins over components that set their own `display` (it was
possible to have a hidden `.rc-card` still showing). `hidden="until-found"` is
left alone.

**Migration:** to show an element, remove its `hidden` attribute instead of
overriding `display` in CSS.

### The theme follows the system by default

`createThemeController`, `initReclaimBehaviors` and `themeInitScript` now follow
`prefers-color-scheme` until a person picks a theme.

**Migration:** pass `{followSystem: false}` (in `initReclaimBehaviors`,
`{theme: {followSystem: false}}`) to start light as before. Pass the same option
to `themeInitScript`.

### `oat.css` is flattened

`@reclaimprotocol/design/oat.css` is now one file inside `@layer oat`, with
Oat's layers renamed `oat-base`, `oat-components` and so on, and its rem sizes
in px, exactly as Oat appears inside `/css`.

**Migration:** only if you referenced Oat's own layer names (`@layer base`) next
to `oat.css`; refer to `oat` instead.

### Fixed

- Dialogs opened without a package trigger (a native `command="show-modal"`
  button, a framework's `showModal()`, an htmx swap) now focus their first field
  too, instead of the header's Close button. Remove local `toggle` handlers that
  did this.
- A childless `.rc-skeleton` (such as an empty `<span>`) is a block, so it takes
  its width and height without a local `display: block`.

### Deprecated

- `--rc-space-1` to `--rc-space-5` still work but are deprecated aliases. Use
  the `--rc-space-NNN` scale, where 100 is 8px:

  | Old            | New              |
  | -------------- | ---------------- |
  | `--rc-space-1` | `--rc-space-050` |
  | `--rc-space-2` | `--rc-space-100` |
  | `--rc-space-3` | `--rc-space-150` |
  | `--rc-space-4` | `--rc-space-200` |
  | `--rc-space-5` | `--rc-space-300` |

  ```sh
  sed -i -E 's/--rc-space-1([^0-9])/--rc-space-050\1/g; s/--rc-space-2([^0-9])/--rc-space-100\1/g; s/--rc-space-3([^0-9])/--rc-space-150\1/g; s/--rc-space-4([^0-9])/--rc-space-200\1/g; s/--rc-space-5([^0-9])/--rc-space-300\1/g' $(git ls-files '*.css' '*.tsx' '*.ts')
  ```

## 0.1.1

Fixes and additions; nothing breaks.

### Install and release

- Releases are GitHub Releases with a prebuilt tarball, installable over HTTPS
  with no Git, SSH or build step. See "Install the package" in the README.
- `package.json` now names the repository over HTTPS.
- GnuMICR is GPL and development-only, so the package no longer ships its font
  files or `@font-face`. Nothing in the package used it; `--rc-font-family-micr`
  still falls back to monospace.

### CSS

- `/css` is one flattened file. Next.js and other bundlers that mishandle
  `@import … layer()` now load it, and Tailwind 3 no longer rejects Oat's nested
  `@layer base`; Oat's inner layers are renamed `oat-base`, `oat-components` and
  so on inside the `oat` layer. The cascade is unchanged.
- New `/fonts.css`: self-hosted IBM Plex Sans and Mono, latin, 400 to 700.
- New `/tailwind.css`: a Tailwind CSS v4 theme that maps the tokens to utilities
  such as `bg-rc-surface-panel` and `p-rc-200`.
- The tokens respond to a `dark` or `light` class as well as `data-theme`.
- New `.rc-prose` for long-form article text, with `--rc-prose-*` tokens.
- New `.rc-ambient` background: corner glows, drifting blobs and sparkles.
- `.rc-dialog[data-size='xl' | 'full']`, and a public `--rc-dialog-inline-size`.
- `.rc-grid[data-min='sm' | 'md' | 'lg']` presets.
- `.rc-circular-progress` reads a public `--rc-progress-percent` (0 to 100).
  `--_progress-value-number` still works.
- `.rc-bottom-tabs` sizes its columns to the number of tabs instead of five.
- Fixed: `.rc-choice-row` anchors its hidden input, so selecting a row no longer
  scrolls the app shell.
- Fixed: `.rc-app-shell` uses `overflow: clip`, so focus and anchors can't
  scroll the shell.
- Fixed: `.rc-skeleton` was defined twice. A skeleton with `<span>` lines is a
  grid of lines; one without children is a plain block. Skeletons stop pulsing
  under reduced motion.

### JavaScript

- Every entry except `/oat` imports safely on a server. `/elements` no longer
  needs `HTMLElement` at import time, and `defineReclaimElements()` is a no-op
  without a DOM.
- `initReclaimBehaviors` is idempotent per root, and each controller can be
  turned off: `initReclaimBehaviors(document, {theme: false})`.
- Behaviors keep working when HTMX or a framework replaces the page: the theme
  controller re-applies to a new theme root and toggle, and the guilloche
  rebuilds in a new host. Applications no longer need to destroy and restart
  them after a swap.
- Theme controller:
  - `attribute: 'data-theme' | 'class' | 'both'`.
  - Sets `color-scheme`.
  - Dispatches a bubbling `reclaim:themechange` event (`THEME_CHANGE_EVENT`).
  - No longer throws when `localStorage` is blocked.
- New `themeInitScript(options)` returns an inline script that applies the saved
  or system theme before the first paint.
- The guilloche repaints its ink when the theme changes and reads it from its
  own element, so nested theme roots work. Under reduced motion it is drawn but
  doesn't move.
- The dialog controller upgrades a server-rendered `dialog.rc-dialog[open]` to a
  modal, and focuses an `autofocus` element or the first field in
  `.rc-dialog__body` before the header's Close button.
- The pointer glow tracks anything with `.rc-button`, including links.
- New `iconSvg(name, {label, class, size})` and `iconParts(name)` for templates
  and JSX.

## 0.1.0

First version, installed from Git.
