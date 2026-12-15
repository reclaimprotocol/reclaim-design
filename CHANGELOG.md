# Changelog

Every version merged to `main` is released as `v<version>` with an installable
tarball. While the version is 0.x, a minor bump (0.1 → 0.2) can break; each
breaking change lists its migration.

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
