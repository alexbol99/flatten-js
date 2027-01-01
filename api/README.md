# Public API

## API reports (2.0)

`core.api.md` and `compat.api.md` list every public declaration of the two entries,
`@flatten-js/core` and `@flatten-js/core/compat`. [API Extractor](https://api-extractor.com/) writes them
from the published typings (`dist/types`), so members tagged `@internal` are not in them. CI fails when a report
does not match the build, so each change of the public API shows up as a diff to review (P4.6 of the 2.0 plan).

    npm run build
    npm run api:report             # update both reports; commit them with the change
    npm run api:report:check       # what CI runs: fail if a report is out of date

- A removed or narrowed declaration is a breaking change, and needs a row in `MIGRATION.md` until 2.0.0 is out.
- Do not edit the reports by hand. A change you did not expect in one means that the change reached the public API.
- "ae-forgotten-export" notes mark types that a public signature uses but the entry does not export. They are
  listed so that a change of their shape is visible too, for example in the functions behind `Distance.point2circle`.

## Runtime surface snapshots (1.7.1)

`surface-<version>.json` lists the public runtime API of a build: every export of the
entry point, and for each class its base class, static members, prototype methods,
getters and setters, and the fields of a default-constructed instance. Members starting
with `_` are listed under `internal`; they are not public API.

`surface-1.7.1.json` is the 1.7.1 baseline. Phase 4 of the 2.0 plan diffs the 2.0
surface against it, and every difference must be either intended (and documented in the
migration guide) or fixed.

    npm run build
    npm run api:surface            # write api/surface-<package version>.json
    npm run api:check              # fail if the build differs from that snapshot
    node scripts/api-surface/surface.js --entry dist/main.cjs --out /tmp/now.json
    node scripts/api-surface/surface.js --check api/surface-1.7.1.json

Notes on the 1.7.1 baseline:
- The default export carries two keys whose value is `undefined`: `Planar_set` and
  `Ray_shooting`. They are leftovers of the global `Flatten` registry.
- `Shape`, `LinkedList` and `CircularLinkedList` are not exported, but exported classes
  inherit from them, so their members are listed under `baseClasses`.
- `esmMatchesCjs` records that `dist/main.mjs` exports the same names as `dist/main.cjs`.

Since P3.7 the package has two entries (ADR 0002). The 1.x surface lives on the compat entry,
so diff the 1.7.1 baseline against `dist/compat.cjs`; the main entry has named exports only
(no default export, no lowercase factories):

    node scripts/api-surface/surface.js --entry dist/compat.cjs --check api/surface-1.7.1.json
