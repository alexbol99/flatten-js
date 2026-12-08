# Consumer API usage (P1.6)

What the two largest consumers of `@flatten-js/core` 1.x import and call, and
which 2.0 compat paths therefore get extra tests.

Snapshot: 2026-12-08, default branch of each repo. Scope: every tscircuit repo
that GitHub code search finds mentioning `@flatten-js/core` (128 repos, of which
17 have source files that import it; the rest only list it in a lockfile or
`package.json`), plus `edrlab/thorium-reader` and `edrlab/r2-navigator-js`
(Readium; thorium-reader vendors a copy of r2-navigator-js's `highlight.ts`, so
the two count as one usage). 123 source files, 27 of them tests.
Method in [the last section](#method).

## Findings that change the 2.0 plan

1. **Lowercase factories are used heavily, by the biggest consumer.**
   `point`, `vector`, `segment`, `line` have about 85 call sites in 6 tscircuit
   repos, 43 of them in `@tscircuit/core`. All 6 import them by name from the
   main entry (`import { point } from "@flatten-js/core"`), and 3 also call
   them as `Flatten.point(...)` through the default import; the plan moves both
   to compat. This is the risk the plan's risk table named; it is confirmed.
   The migration guide should lead with it, and the find-and-replace
   `point(` → `new Point(` must be tested.
2. **Default import `Flatten` is used by 7 of 18 consumers**, including
   `@tscircuit/core` and `footprinter`, both as a value (`new Flatten.Polygon`,
   `Flatten.BooleanOperations.subtract`) and as a type namespace
   (`Flatten.Face`, `Flatten.Polygon`, `Flatten.Point` in type positions).
   The compat entry's types must keep the merged namespace so that
   `Flatten.Face` still works as a type.
3. **Namespace import `import * as Flatten` is common** (`checks`, `core`,
   `circuit-json-to-flattenjs`). It keeps working on the 2.0 main entry only
   for named exports; `Flatten.Utils.getTolerance()`, `Flatten.Utils.EQ`,
   `Flatten.Edge`, `Flatten.ORIENTATION` must stay named exports of the main
   entry.
4. **Two copies of the library in one process are real.** `tscircuit/checks`
   loads `@flatten-js/core` once via `import` and once via `createRequire`
   (ESM and CJS builds), asserts that `other.Polygon !== Polygon`, and bridges
   the two with `new Polygon(foreign.toJSON())` because flatten-js's own
   `instanceof` dispatch fails on foreign shapes. 2.0 must keep
   `toJSON()` → constructor round-trips lossless (arcs, face winding), and the
   compat entry must re-export the main entry's classes rather than build a
   second copy, so that main and compat never split class identity.
5. **`instanceof` on library classes is common** (`Segment`, `Arc`, `Box`,
   `Polygon`, `Edge`, in 6 repos). Consumers rely on boolean ops returning
   exactly these classes; the subclass work must not change what a plain
   1.x call returns.
6. **Nobody assigns `Flatten.DP_TOL` or calls `setTolerance`.** `checks` reads
   `Utils.getTolerance()`. The compat setter for `DP_TOL` that the plan held
   open is not needed for these consumers; `getTolerance` must stay.
7. **`svg()` output is parsed, not only displayed.** `circuit-json-to-lbrn`
   turns `polygon.svg()` into LightBurn shape paths, and Readium builds SVG
   path masks from `polygon.scale(...).svg({...})`. The `d` attribute format
   (and attribute handling) is API for them; the golden suite's `svg()`
   snapshots cover this and must stay exact.
8. **Readium walks the face linked list directly.** `face.first`, `face.last`,
   `edge.next`/`prev`, `edge.shape`, `edge.isSegment`, `edge.isArc`,
   `face.orientation()`, `polygon.deleteFace`/`addFace`, and destructures
   `const { unify, subtract } = BooleanOperations`. `BooleanOperations` must
   stay an object of functions on the main entry, not only separate exports.
   It also imports the bare constants `CCW` and `CW` alongside `ORIENTATION`.
9. **No consumer mutates the library** (no `Flatten.X =` assignments, no
   prototype patching, no subclassing of flatten-js classes).
10. **Versions in use** range from 1.6.2 to 1.7.0; `checks` pins `*`,
    `core` pins `1.7.0`. Nobody imports a deep path (`@flatten-js/core/src/...`)
    or `@flatten-js/core/dist/...`.

## What tscircuit uses it for

Every tscircuit use is algorithmic geometry on PCB shapes. None of it is
interactive (no hit-testing, dragging or picking in a UI), and rendering is a
side use. Grouped by the job the code does (source files, tests excluded):

| Job | Repos | What flatten-js does there |
|---|---|---|
| Circuit evaluation (runs in the browser editor on every edit and in the CLI) | core | board outline polygons, "route outside board" check, autorouting bounds, copper pours (board minus obstacles, then B-rep with arc bulges from `sweep`), floating copper detection, panelization (tabs, mouse bites, routing slots), solder paste contours (offset with `Line` miter intersections) |
| Design rule checks | checks, circuit-json-util, tscircuitboy-advance | pour shorts, copper-to-cutout and hole clearance, board support, components over cutouts or off board; its own even/odd point-in-polygon over `polygon.edges.search(box)` instead of `polygon.contains` |
| Circuit JSON to polygons (feeds DRC and exports) | circuit-json-to-flattenjs, circuit-json-to-geometry | pads, traces, holes, cutouts per layer, unified with boolean ops |
| Fabrication export | circuit-json-to-lbrn | LightBurn laser-cut files: trace outlines, clearance areas, copper cut-fill, soldermask; shapes made by parsing `polygon.svg()` |
| Autorouting | find-convex-regions, pcb-poly-hyper-graph, tscircuit-autorouter | union of obstacle outlines, offsets, point near polygon, trace-to-obstacle clearance |
| Footprint and layout generation | footprinter, calculate-packing | pad and silkscreen shapes by boolean difference; packed component outlines |
| Importers | kicad-to-circuit-json, dsn-to-circuit-json | courtyard contours, custom pad outlines, pad-to-trace stitching |
| Analysis and debug drawing | signal-integrity-pipeline, image-utils, debug SVG writers | copper contacts and plan views for signal-integrity reports; SVG paths to polygons |
| Build time | alphabet | font outlines unified once in a build script |

What this means for 2.0:

- **Boolean ops are the core dependency.** `subtract`, `unify`, `intersect`
  appear in 30 source files. Several callers wrap them in try/catch and fall
  back (footprinter has 9 catch blocks, calculate-packing 5, the obstacle
  union in 2 autorouting repos keeps the unmerged rings if flatten-js throws).
  Which inputs throw is behavior they depend on, so the golden suite should
  cover the failure cases too, not only the results.
- **Error text is matched.** circuit-json-to-flattenjs compares
  `error.message === "Unresolved boundary conflict in boolean operation"`
  and, on that error, retries the subtract scaled to micrometers, because
  flatten-js's tolerance is absolute. Keep the message exactly, or give
  errors a stable `code` and keep the message too. This workaround is the use
  case for the per-call `{ tolerance }` option (P4.5); the migration guide can
  show it.
- **Output orientation is assumed.** core's copper pour reads outer faces as
  CCW and holes as CW after boolean ops ("Flatten-js provides outer face as CCW
  and inner faces as CW"). Golden snapshots must record face orientation.
- **Speed matters on interactive paths.** core runs on every edit in the
  browser editor, so pour and panel generation sit on the user's latency path;
  the P1.4 benchmarks on boolean ops are the right guard.
- **Internal structures are used.** `polygon.edges.search(box)` (the
  PlanarSet / interval-tree index), `face.first`, `edge.prev`, `edge.shape`.
  These must stay public or get a documented replacement.

## Compat paths that get extra tests

These go into P4.3 and P4.4 (and test/migration/) on top of the 1.x suite run
against compat. Each one is a pattern found above, written as a small test.

| # | Pattern | Entry | Source |
|---|---|---|---|
| 1 | `import Flatten from` then `new Flatten.Polygon`, `Flatten.point`, `Flatten.BooleanOperations.subtract/unify/intersect`, `Flatten.ORIENTATION.CW`, `Flatten.Utils.EQ_0`, `new Flatten.Line(...).intersect(...)`, `new Flatten.Matrix(...)` | compat | tscircuit/core |
| 2 | `Flatten.Face`, `Flatten.Polygon`, `Flatten.Point` used as types through the default import (tsc check) | compat | core, circuit-json-to-lbrn |
| 3 | `import { point, vector, segment, line } from` | compat; main must fail with a clear message | core, find-convex-regions, pcb-poly-hyper-graph, image-utils, circuit-json-to-geometry, circuit-json-to-lbrn |
| 4 | `import * as Flatten from` then `Flatten.Utils.getTolerance()`, `Flatten.Utils.EQ`, `Flatten.Edge`, `Flatten.Segment`, `Flatten.Arc` with `instanceof` | main | tscircuit/checks |
| 5 | `require('@flatten-js/core')` and `import` in one process: `new A.Polygon(b.toJSON())` deep-equals `b.toJSON()`, with arcs and holes | main, CJS + ESM | tscircuit/checks |
| 6 | compat and main export the same class objects (`compat.Polygon === main.Polygon`) | both | follows from 4 |
| 7 | `const { unify, subtract } = BooleanOperations` | main | Readium |
| 8 | named `CCW`, `CW`, `ORIENTATION`, `Utils`, `Face`, `Edge` from main | main | Readium |
| 9 | face walk: `face.first` … `edge.next` until `face.last`, `edge.isSegment/isArc`, `deleteFace`, `addFace(shapes)`, `face.orientation()` | main | Readium, core |
| 10 | `polygon.scale(k, k).svg({...})` and `polygon.svg()` string, exact | main | Readium, circuit-json-to-lbrn |
| 11 | `new Polygon(x)` for `x` = point array, shape array, `Box`, `Circle`, `toJSON()` output | main | all |
| 12 | `const { Arc, Segment } = await import("@flatten-js/core")` | main | circuit-json-to-flattenjs |
| 13 | type-only imports: `import type { Polygon, PolygonEdge, Box, Segment, Line, Face } from` | main | checks, signal-integrity-pipeline, circuit-json-to-geometry |
| 14 | `BooleanOperations.subtract` that throws keeps the same `Error` message text, and the same inputs still throw | main | circuit-json-to-flattenjs, footprinter |
| 15 | boolean op results: outer faces CCW, holes CW | main | tscircuit/core |
| 16 | `polygon.edges.search(box)` returns `Edge` objects | main | tscircuit/checks |

`PolygonEdge` is a type that 2 repos import; it must survive the move from
hand-written `index.d.ts` to generated types (P3/P4 api-extractor diff).

## Appendix A: import styles per repo

Counts are files. "named (type)" is `import type {…}`.

| Repo | Files | default | namespace | named | other |
|---|---|---|---|---|---|
| tscircuit/core | 21 | 6 | 5 | 11 | |
| tscircuit/checks | 19 | | 8 | 9 + 2 type | `createRequire` second copy, `typeof import()` |
| tscircuit/circuit-json-to-lbrn | 18 | 4 + 1 type | | 11 + 2 type | |
| tscircuit/signal-integrity-pipeline | 14 | | | 11 + 3 type | |
| tscircuit/circuit-json-to-geometry | 13 | 4 + 1 type | | 4 + 9 type | |
| tscircuit/circuit-json-to-flattenjs | 8 | | 1 | 5 + 2 type | `await import()` destructured |
| tscircuit/circuit-json-util | 4 | | | 4 | |
| tscircuit/calculate-packing | 3 | 2 + 1 type | | | |
| tscircuit/dsn-to-circuit-json | 3 | 3 | 1 type | | |
| tscircuit/find-convex-regions | 3 | | | 3 | |
| tscircuit/footprinter | 3 | 3 | | | |
| tscircuit/pcb-poly-hyper-graph | 3 | | | 3 | |
| tscircuit/kicad-to-circuit-json | 2 | 1 | | 1 | |
| tscircuit/alphabet | 1 | | | 1 | |
| tscircuit/image-utils | 1 | | | 1 | |
| tscircuit/tscircuit-autorouter | 1 | | | 1 | |
| tscircuit/tscircuitboy-advance | 1 | | | 1 | |
| edrlab/r2-navigator-js (+ thorium-reader copy) | 2 + 1 | | | 3 | |

## Appendix B: symbols imported by name

Occurrences (import statements) / repos.

| Symbol | Uses | Repos | Main entry in 2.0 |
|---|---|---|---|
| `Polygon` | 42 (+23 type-only) | 16 | yes |
| `Point` | 27 (+2 type) | 9 | yes |
| `point` | 22 | 6 | **compat only** |
| `Box` | 18 (+3 type) | 8 | yes |
| `BooleanOperations` | 13 | 11 | yes, as object |
| `Segment` | 13 (+3 type) | 7 | yes |
| `Vector` | 8 | 6 | yes |
| `Arc` | 7 (+1 type) | 5 | yes |
| `Circle` | 6 | 4 | yes |
| `ORIENTATION` | 5 | 5 | yes |
| `vector` | 4 | 3 | **compat only** |
| `segment` | 4 | 2 | **compat only** |
| `Utils` | 3 | 3 | yes |
| `line` | 2 | 2 | **compat only** |
| `Matrix` | 2 | 2 | yes |
| `Face`, `Edge`, `CCW`, `CW` | 2 each | 2 (Readium) | yes |
| `Line` | 1 (+2 type) | 3 | yes |
| `PolygonEdge` (type) | 2 | 2 | yes, as type |
| `Relations` | 1 | 1 | yes |

## Appendix C: members reached through a default or namespace import

| Member | Uses | Repos |
|---|---|---|
| `Polygon` | 160 | 9 |
| `Point` | 103 | 7 |
| `Segment` | 24 | 5 |
| `point()` | 24 | 3 (core, circuit-json-to-geometry, circuit-json-to-lbrn) |
| `BooleanOperations.subtract` | 23 | 3 |
| `Arc` | 23 | 4 |
| `Box` | 21 | 5 |
| `Circle` | 14 | 6 |
| `BooleanOperations.unify` | 8 | 4 |
| `Vector` | 7 | 4 |
| `ORIENTATION` | 7 | 1 |
| `BooleanOperations.intersect` | 6 | 3 |
| `Face` | 6 | 1 |
| `Utils.EQ` | 5 | 1 |
| `vector()` | 5 | 1 |
| `segment()` | 3 | 1 |
| `Utils.getTolerance` | 2 | 1 |
| `Line` | 2 | 1 |
| `Edge`, `Utils.EQ_0`, `Matrix`, `line()` | 1 each | 1 |

## Appendix D: methods called

Calls of a flatten-js method name in files that import the library. Heuristic:
a call like `.contains(` may be on a non-flatten object, so read these as an
upper bound and a ranking, not exact counts.

| Method | Calls | Repos |
|---|---|---|
| `contains` | 100 | 13 |
| `addFace` | 76 | 12 |
| `orientation` | 73 | 7 |
| `area` | 56 | 7 |
| `intersect` | 36 | 9 |
| `translate` | 36 | 7 |
| `subtract` | 31 | 6 |
| `multiply` | 28 | 4 |
| `scale` | 23 | 5 |
| `distanceTo` | 22 | 8 |
| `clone` | 17 | 6 |
| `toJSON` | 16 | 1 |
| `rotate` | 15 | 5 |
| `splitToIslands` | 13 | 5 |
| `svg` | 13 | 4 |
| `isEmpty` | 12 | 3 |
| `deleteFace` | 10 | 2 |
| `normalize` | 9 | 7 |
| `isValid` | 8 | 4 |
| `middle`, `transform`, `not_intersect`, `merge` | 5–6 each | 2–3 |
| `dot`, `cross`, `extend`, `pointAtLength`, `toPoints`, `rotate90CW`, `rotate90CCW`, `tangentInStart`, `breakToFunctional`, `angleTo`, `equalTo` | 2–4 each | 1–3 |
| `invert`, `findEdgeByPoint`, `isZeroLength`, `signedArea` | 1 each | 1 |

Getters and fields read most: `box` with `xmin/ymin/xmax/ymax`, `start`,
`end`, `center`, `faces`, `edges`, `vertices`, `shape`, `shapes`, `r`,
`sweep`, `counterClockwise`, `slope`, `isSegment`, `isArc`, `first`, `last`,
`pc`, `ps`, `startAngle`, `name`.

## Method

1. `gh api search/code` for `"@flatten-js/core"` in `org:tscircuit` (4 pages,
   387 hits, 128 repos) and in `edrlab/thorium-reader` and
   `edrlab/r2-navigator-js`.
2. Shallow clones of every repo with more than one hit, plus the Readium repos;
   the single-hit repos were spot-checked and are lockfile or `package.json`
   entries.
3. `python3 -I scripts/consumer-usage/scan.py <clones-dir> src` parses import
   statements (static, `import type`, dynamic `import()`, `require`), follows
   default and namespace bindings to the members they reach, and counts calls
   of names that flatten-js's classes define. Comments are stripped first;
   `node_modules`, `dist` and build output are skipped.

Commits scanned:

| Repo | Commit | Date | `@flatten-js/core` range |
|---|---|---|---|
| edrlab/r2-navigator-js | 01a5d14 | 2025-11-24 | ^1.6.5 |
| edrlab/thorium-reader | 3a77371 | 2026-12-07 | ^1.6.16 |
| tscircuit/alphabet | 83e9773 | 2026-09-12 | ^1.6.6 |
| tscircuit/calculate-packing | c177bc5 | 2026-09-23 | ^1.6.2 |
| tscircuit/checks | 4580d0d | 2026-12-02 | * |
| tscircuit/circuit-json-to-flattenjs | 1cb821e | 2026-09-29 | ^1.6.14 |
| tscircuit/circuit-json-to-geometry | b8d6b92 | 2025-12-03 | ^1.6.8 |
| tscircuit/circuit-json-to-lbrn | af882f3 | 2026-08-19 | ^1.6.8 |
| tscircuit/circuit-json-util | 570bd1e | 2026-11-29 | ^1.6.14 |
| tscircuit/core | 7960585 | 2026-12-08 | 1.7.0 |
| tscircuit/dsn-to-circuit-json | 08cfbcf | 2026-08-20 | ^1.6.10 |
| tscircuit/find-convex-regions | c80f351 | 2026-03-05 | ^1.6.10 |
| tscircuit/footprinter | 3f1cb7d | 2026-11-24 | ^1.6.2 |
| tscircuit/image-utils | 81a79bc | 2026-08-19 | ^1.6.2 |
| tscircuit/kicad-to-circuit-json | aaab44e | 2026-12-07 | ^1.6.12 |
| tscircuit/pcb-poly-hyper-graph | 80db146 | 2026-05-01 | ^1.6.10 |
| tscircuit/signal-integrity-pipeline | 0f5ddb6 | 2026-12-04 | 1.6.14 |
| tscircuit/tscircuit-autorouter | 98db015 | 2026-11-27 | ^1.6.15 |
| tscircuit/tscircuitboy-advance | 196836c | 2026-10-31 | 1.6.14 |

Re-run before beta.0 (P7.1) to catch usage added since this snapshot.
