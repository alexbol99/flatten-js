# Golden corpus

The golden corpus records what `@flatten-js/core` 1.7.1 returns for a fixed set of shapes and
operations. The 2.0 TypeScript port must reproduce these results. The corpus is milestone P1.1 of the
2.0 plan; the runner that replays it is P1.2.

## Layout

| Path | What it holds |
| --- | --- |
| `fixtures/*.json` | Shape sets. Each shape is given as `json` (the `toJSON()` form, with a `type`), as `wkt`, or as `wktFile` |
| `fixtures/_matrices.json` | Affine matrices used by the `transform` operation, as `[a, b, c, d, tx, ty]` |
| `fixtures/large/*.wkt` | 1k, 10k and 50k-edge polygons, written by `scripts/golden/make-large-fixtures.js` |
| `snapshots/*.json` | Recorded results, one file per fixture |
| `lib/corpus.js` | Loads fixtures and builds shapes through explicit constructors |
| `lib/record.js` | Runs the operations and serializes the results |
| `lib/compare.js` | Compares a recorded result with a recomputed one |
| `golden.js` | The runner: a Vitest suite that replays every snapshot item |

## Fixtures

| Fixture | Shapes | Pairs recorded |
| --- | --- | --- |
| `classes` | One of every class: Point, Vector, Segment, Arc, Circle, Line, Ray, Box, Multiline, Polygon (segments and arcs) | Every ordered pair (Vector excluded) |
| `degenerate` | Zero-length segment, full-circle arcs, tangent circle and line, polygons that touch by edge, by vertex, coincide, share part of an edge, a hole and its filler, two islands, a collinear vertex, a disk | Every ordered pair |
| `issues` | Shapes from #207, #211, #229 (both pairs) and #241 | Ordered pairs within each issue |
| `wkt` | POINT, LINESTRING, POLYGON with a hole, MULTIPOLYGON, a real-world MULTIPOLYGON of 16 chamfered rectangles | Every ordered pair |
| `large` | Two crossing star-shaped polygons at 1k, 10k and 50k edges | (a, b) only; 50k skips `relate` and boolean ops |

A fixture may set `groups` (pairs are recorded within each group), `ordered: false` on a group
(record only `(a, b)`), `ops` on a group (binary operations to run), `pairs: false` on a shape
(no binary operations), and `probes` (points used by `contains`, `ray_shoot` and `split`).

## Operations

Per shape: `toJSON`, `svg()`, `area()`, `transform` with each matrix, `contains` and `ray_shoot`
(polygons) at each probe, `split` at the shape's middle, start, end, each edge's middle and start
(multilines), and every probe on the shape.

Per ordered pair: `a.intersect(b)`, `a.distanceTo(b)`, `Relations.relate(a, b)` (the DE-9IM
matrix), the predicates `equal`, `intersect`, `touch`, `disjoint`, `inside`, `covered`, `contain`,
`cover`, and for two polygons `BooleanOperations` `unify`, `subtract`, `intersect`, `innerClip`,
`outerClip`.

Every shape is rebuilt from its fixture for every operation, so a mutating call cannot leak into
the next one.

## Snapshot conventions

- A thrown error is `{"$error": message, "type": error name}`. Library errors have type `Error`.
  `TypeError` and friends are crashes inside 1.7.1 whose wording depends on the engine and on Babel,
  so a runner should compare their type, not their message.
- `undefined` is `{"$undefined": true}`; `NaN` and `±Infinity` are `{"$number": "NaN"}` and so on.
- Polygon, Multiline and Face are `{"type", "json"}` because their `toJSON()` is a bare array.
- Point lists from `intersect()` have no meaningful order in 1.x. They are stored sorted by x,
  then y, as `{"order": "sorted", "value": [...]}`. Everything else keeps 1.7.1 order.
- A result longer than 20,000 JSON characters is stored as
  `{"$digest": "sha256:…", "chars": n, "summary": {...}}`. The digest is over `JSON.stringify` of
  the serialized result; the summary (faces, edges, area or length) shows what changed when the
  digest does not match.
- Numbers are stored as JavaScript prints them, which round-trips exactly. `-0` prints as `0`.

## Replaying

```
npm test                                    # includes the golden suite, without the full tier
npm run golden                              # golden suite only, without the full tier
npm run golden:full                         # everything, including the 10k and 50k polygons
GOLDEN_FIXTURES=classes,wkt npm run golden  # named fixtures only
```

The runner rebuilds each shape from its fixture, runs the same code as the recorder, and compares
the result with the snapshot exactly: same numbers, same order, same keys. Each shape (unary
operations) and each pair (binary operations) is one test, and a failure lists the path of every
differing value, for example `classes.unary["point"].transform.rotate(pi/6).x`. The only loose
match is the one in the conventions below: a crash (`TypeError` and friends) matches any crash of
the same type. A test also checks that the snapshot holds exactly the shapes and pairs the
fixture defines, so a stale snapshot fails too.

Shapes marked `"tier": "full"` (the 10k and 50k polygons) take minutes in 1.7.1, so `npm test`
skips every item that uses them and lists them as pending. CI replays them in a separate
`Golden corpus (full)` job, which is not a required check.

## Recording

```
npm run golden:record              # all fixtures
npm run golden:record -- classes   # named fixtures only
npm run golden:record -- large --verbose
```

Everything except `large` records in a few seconds. `large` takes about 6 minutes, almost all of
it in the boolean operations and `relate` on the 10k pair: in 1.7.1 these grow about
quadratically with edge count (about 20 s per boolean operation at 10k edges).

The snapshots are the 1.7.1 baseline. Re-record only on purpose, and explain every changed
result in the pull request.
