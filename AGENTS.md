# Guide for coding agents

flatten-js is a 2D geometry library in TypeScript: shapes, intersections, distances, relations (DE-9IM) and boolean
operations on polygons. Commands, branches and pull request rules are in [CONTRIBUTING.md](CONTRIBUTING.md); read it
first. This file adds what is not obvious from the code.

## Layout

| Path | What it holds |
| --- | --- |
| `index.ts` | Main entry, `@flatten-js/core`: named exports only |
| `src/compat/` | `@flatten-js/core/compat`: the 1.x default `Flatten` object and the factories `point()`, `segment()`... |
| `src/math/` | Classes that are not shapes: `Vector`, `Matrix`, `Box` |
| `src/shapes/` | Shape classes, with `Edge` and `Face` |
| `src/algorithms/` | Functions for pairs of shapes, and boolean operations |
| `src/data_structures/` | `PlanarSet`, linked lists, `DE9IM`, intersection bookkeeping |
| `src/utils/` | Tolerance, type checks (`kind.ts`), errors, WKT |
| `adr/` | Design decisions: [module layout](adr/0001-module-layout.md), [public surface](adr/0002-public-surface.md) |
| `codemod/v2.cjs` | The 1.x to 2.0 codemod, published with the package |

`dist/` and `api/*.api.md` are generated: never edit them by hand.

## Rules for the source

- **Imports go to the same or a lower group:** leaves, then linear shapes, then curves, then polygons. If a method gets a
  shape of a higher group, it calls back into that shape (ADR 0001, section 3). Use `import type` when you only need the
  type. A new module must be added to a group in `.dependency-cruiser.cjs`.
- **No side effects at the top level of a module.** Bundlers drop unused modules because of `"sideEffects": false`.
- **Check types with `isPoint()`, `isSegment()`... from `src/utils/kind.ts`, not `instanceof`.** An app can load two copies
  of the library.
- **Compare numbers with `EQ`, `LT`, `GE`... from `src/utils/utils.ts`, not `===` or `<`.** Functions that take
  `{tolerance}` pass it down to every comparison they make. Never change the global tolerance inside the library.
- **Build results with `this.create()` when they are of the receiver's class, and pass other shapes through
  `this.adopt()`,** so that subclasses get their own types back (ADR 0001, section 7).
- **Throw errors from `src/utils/errors.ts`.** Each has a typed `code`.
- **Mark internal members `@internal`.** TypeScript `private` and `protected` are not used in the published types: they
  make the same class from two copies incompatible.
- **Comment every public export and member.** The docs site is made from these comments. An `@example` is a complete
  script that imports from `@flatten-js/core`; the tests run it and check each `expression; // => value` line.

## Geometry facts that cause bugs

- A polygon is a set of faces. Islands and holes must be wound in opposite directions.
- Boolean operations throw when the two polygons are wound in different directions. They never change their operands.
- The y axis has no fixed direction. `CCW` is counterclockwise when y points up, so it looks clockwise in SVG.
- A polygon edge holds a `Segment` or an `Arc`. Test new polygon code with both.
- A `Box` is a bounding box, not a shape. Use `Rect` as a shape.

## Before you open a pull request

Build, then run `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run lint:deps`,
`npm run api:report:check`, `npm run docs:check` and `npm run size`. Fix a bug at its cause, not where it shows.
