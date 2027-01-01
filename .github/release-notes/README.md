# Release notes

Notes for each GitHub release, one file per version: `vX.Y.Z.md`
(Markdown, as shown on the GitHub release page).

## Releasing version X.Y.Z

1. Add `vX.Y.Z.md` here with the release notes.
2. Bump the version: `npm version X.Y.Z --no-git-tag-version`.
3. Commit everything as `chore: release X.Y.Z` and push the commit to master.

The `release` workflow (`.github/workflows/publish.yml`) then runs the tests, publishes to npm,
and creates the annotated tag `vX.Y.Z` and the GitHub release with these notes.
It acts only when the subject of the pushed commit is exactly `chore: release X.Y.Z`,
X.Y.Z matches `package.json`, and tag `vX.Y.Z` does not exist yet.

Pushing an annotated tag `vX.Y.Z` yourself still works too: the workflow publishes to npm
and creates the GitHub release if there is none yet.

## Prereleases (2.0.0-alpha.N, -beta.N, -rc.N)

Prereleases are released the same way, but from the `next` branch: add `v2.0.0-alpha.0.md`,
bump to `2.0.0-alpha.0`, commit `chore: release 2.0.0-alpha.0` and push it to `next`.
Each prerelease's notes list what changed since the previous prerelease.

The workflow publishes any version with a `-` under the npm dist-tag `next`
(`npm i @flatten-js/core@next`) and marks the GitHub release as a prerelease, so it
never becomes `latest`. It refuses a prerelease version on master and a stable
version on next.

To check the publish path without publishing, run the `release` workflow by hand
(Actions > release > Run workflow) and optionally give a version such as
`2.0.0-alpha.0`. It builds, tests and runs `npm publish --dry-run` with the
dist-tag that version would get.

For the final 2.0.0, also switch the examples from `@flatten-js/core@next` to 2.0: both `package.json` files, both
pages in `examples/browser`, `examples/README.md` and the `CDN` pattern in `scripts/examples/check.mjs`.
