# Contributing to flatten-js

Bug reports and pull requests are welcome. For a bug, open an [issue](https://github.com/alexbol99/flatten-js/issues)
with the shapes as JSON (`JSON.stringify(shape)`) or WKT, the call you made, and what you expected. For a new feature,
open an issue first, so that we can agree on it before you write code.

## Branches

- `next` is 2.0. Base your work on it.
- `master` is 1.x, for bug fixes only. A bug that exists in both needs a pull request for each.

## Set up

You need Node.js 22.12 or newer (the library itself runs on 20).

```sh
npm ci
npm run build
npm test
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Bundles and type declarations in `dist/`. Most checks below read `dist/`, so build first |
| `npm test` | All tests, type tests and coverage. One file: `npx vitest run test/shapes/arc.js` |
| `npm run typecheck` | TypeScript, for the sources and the type tests |
| `npm run lint`, `npm run format` | ESLint; Prettier (writes the files) |
| `npm run lint:deps` | Imports between modules follow [ADR 0001](adr/0001-module-layout.md) |
| `npm run docs:check` | Every public export has a comment and the links in comments work. `npm run docs:site` builds the whole docs site in `site/` |
| `npm run golden` | Compares results with the recorded ones, see [test/golden](test/golden/README.md). `golden:full` adds the large polygons and takes minutes |
| `npm run api:report` | Updates the [API reports](api/README.md) after a change of the public API |
| `npm run size` | Bundle sizes against their [limits](scripts/size/README.md) |
| `npm run bench` | [Benchmarks](bench/README.md) |
| `npm run check:examples` | Runs the [examples](examples/README.md) against the built package. Needs Chrome |

## Pull requests

- **Tests.** A bug fix comes with a test that fails without it. New behavior of a shape or an operation also gets a case
  in the golden corpus, if the existing cases do not cover it.
- **Golden differences.** The golden snapshots hold the results of 1.7.1. If your change alters one, either it is a bug
  in the change, or the new result is better: then record it again and explain each difference in the pull request.
- **Public API.** If an API report changes, commit it. A breaking change also needs an entry in
  [MIGRATION.md](MIGRATION.md), with its example in `test/migration/`.
- **Size and speed.** Raise a limit in `.size-limit.json` only with the reason in `scripts/size/README.md`.
- **Title.** Pull requests are squashed, and the title becomes the commit: `fix: ...`, `feat: ...`, `docs: ...`, with `!`
  for a breaking change.

Releases are described in [.github/release-notes](.github/release-notes/README.md).
