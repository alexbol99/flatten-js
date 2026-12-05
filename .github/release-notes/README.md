# Release notes

Notes for each GitHub release, one file per version: `vX.Y.Z.md`
(Markdown, as shown on the GitHub release page).

## Releasing version X.Y.Z

1. Add `vX.Y.Z.md` here with the release notes.
2. Bump the version: `npm version X.Y.Z --no-git-tag-version`.
3. Rebuild the bundles with `npm run build` and, when the API or README changed, the docs with `npm run generate-docs`.
4. Commit everything as `chore: release X.Y.Z` and push the commit to master.

The `release` workflow (`.github/workflows/publish.yml`) then runs the tests, publishes to npm,
and creates the annotated tag `vX.Y.Z` and the GitHub release with these notes.
It acts only when the subject of the pushed commit is exactly `chore: release X.Y.Z`,
X.Y.Z matches `package.json`, and tag `vX.Y.Z` does not exist yet.

Pushing an annotated tag `vX.Y.Z` yourself still works too: the workflow publishes to npm
and creates the GitHub release if there is none yet.
