# Release a version

The package is released from `main` as a GitHub Release with a packed tarball.
Nothing is published to npm. A merge to `main` that changes `version` in
`package.json` makes the release; no one tags or uploads by hand.

## Decide whether a change needs a release

A pull request needs a version bump and a changelog section when it changes what
consumers install. CI's `version` job (`scripts/check-version.mjs`) treats these
as shipped:

- `src/`, `tokens/` and `assets/brand/`
- `scripts/build-design-package.mjs` and `scripts/build-tokens.mjs`
- `tsconfig.json`
- any `package.json` field except `devDependencies`

Documentation, tests, the catalog and dev-tool upgrades don't need a release.
Group several of them into the next release instead of releasing each one.

## Choose the version

Use semantic versioning. While the version is 0.x:

- A breaking change bumps the minor version: 0.2.3 → 0.3.0.
- Anything else, including a new feature or a fix, bumps the patch: 0.2.3 →
  0.2.4.

A change is breaking when a consumer must edit code, markup or CSS to keep the
same result. Examples: a removed or renamed class, custom property, export or
entry point, a changed default, or a changed layout value.

## Prepare the pull request

1. Bump `version` in `package.json`. Don't edit `package-lock.json` by hand; run
   `npm install` so its root version matches.
2. Add a `## <version>` section to the top of `CHANGELOG.md`, using `###`
   headings such as **Breaking**, **Added**, **Changed**, **Deprecated** and
   **Fixed**. The Release workflow copies this section into the GitHub Release
   body and appends the install command.
3. Give every breaking change a **Migration** note with the exact before and
   after, so a consumer can apply it without reading the diff.
4. Run the checks:

   ```sh
   npm run style:fix
   npm run verify:full
   npm run test:consumers
   ```

   `test:consumers` packs the package and installs the tarball into small Vite
   (with Tailwind 4), Next.js and Node projects, then builds them. CI runs it on
   every pull request too.

5. Open the pull request against `main`. The org's merge ruleset requires an
   approval from someone other than the author and a passing **Reclaim Merge
   Gate** check; admins can't bypass it.

Stacked releases work: merge the lower pull request first, retarget the next one
to `main`, and merge it. Each merge releases its own version.

## Merge and check the release

When the pull request merges, `.github/workflows/release.yml`:

1. Reads `version` from `package.json` and stops if the tag `v<version>` already
   exists.
2. Runs `npm ci` and `npm test`.
3. Runs `npm pack` to make `reclaimprotocol-design-<version>.tgz`.
4. Creates the tag `v<version>` on the merge commit and a GitHub Release with
   the tarball attached.

Check that it worked:

```sh
gh run list --workflow release.yml --limit 1
gh release view v<version> --json assets --jq '.assets[].name'
```

The release must list `reclaimprotocol-design-<version>.tgz`. Consumers then
install:

```text
https://github.com/reclaimprotocol/reclaim-design/releases/download/v<version>/reclaimprotocol-design-<version>.tgz
```

## Fix a failed release

- **The workflow failed before creating the release** (for example, a test
  failed): fix the cause in a new pull request and merge it. The workflow runs
  on every push to `main` and releases the current version while its tag is
  missing, so that merge makes the release. If the fix changes shipped files, CI
  asks for a new version; bump the patch and add its changelog section.
- **The workflow failed for a transient reason**: re-run it from the Actions tab
  or with `gh run rerun <run-id>`.
- **A release shipped with a bug**: don't move or delete the tag, because
  lockfiles already record its integrity hash. Release a patch version with the
  fix.

## Update the consumers

After the release exists, update each application that depends on the package:

1. Change the dependency URL to the new version, in both the tag and the file
   name.
2. Apply the changelog's migration notes.
3. Run `npm install`, build and test the application, and commit `package.json`
   with the lockfile.

The README's [install section](../README.md#install-the-package) describes the
tarball and Git install methods that consumers can use.
