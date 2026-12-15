# Contributing

Every component change must include:

1. A contract change in `specs` when public behavior changes.
2. A web implementation and catalog state.
3. Keyboard, accessibility, and state tests.
4. A version bump and a `CHANGELOG.md` entry when anything the package ships
   changes (see [Release a version](#release-a-version)).

Don't edit generated files. Change the token JSON and run
`npm run tokens:build`.

Follow the repository's [style guide](docs/style-guide.md). Apply safe automatic
fixes before verification:

```sh
npm run style:fix
npm run verify
```

Review visual changes in light and dark themes, at high text scaling, in narrow
layouts, and with reduced motion enabled. Raw values in components require a
comment that explains why no token applies.

## Release a version

The package is released from `main` as a GitHub Release tarball, never published
to npm. In short:

1. Bump `version` in `package.json`. While the version is 0.x, a breaking change
   bumps the minor version (0.1.x → 0.2.0); anything else bumps the patch.
2. Add a `## <version>` section to the top of `CHANGELOG.md`. Give every
   breaking change a **Migration** note with the exact before and after.
3. Run `npm run verify:full` and `npm run test:consumers`.
4. Merge the pull request. The Release workflow tags `v<version>` and attaches
   `reclaimprotocol-design-<version>.tgz` to a GitHub Release.

CI's `version` job fails a pull request that changes shipped files without the
first two steps. [docs/releasing.md](docs/releasing.md) has the full procedure,
including how to check a release, fix a failed one and update consumers.
