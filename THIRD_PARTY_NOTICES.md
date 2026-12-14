# Third-party notices

## Oat

The Oat source in `src/oat` is pinned to commit
`32955ad1b65be51f13bc6be802611de80db9e357`. Oat is Copyright (c) 2026 Kailash
Nadh and uses the MIT License. The license and vendor record are in
`vendor/oat`.

## IBM Plex

IBM Plex Sans and IBM Plex Mono in `assets/brand/fonts/ibm-plex`, shipped in
`dist/fonts/files`, are Copyright IBM Corp. and use the SIL Open Font License
1.1. The license texts are `OFL-sans.txt` and `OFL-mono.txt` beside the fonts.
The files are the latin subsets published by Fontsource.

## GnuMICR

The GnuMICR files in `assets/brand/fonts` and `src/tokens/assets` are by Eric
Sandeen and use the GNU GPL. These files are development-only assets. The
package build leaves them out of `dist`, so releases never contain them.

GnuMICR is decorative and never communicates required product information. The
design system works with its monospace fallback stack.
