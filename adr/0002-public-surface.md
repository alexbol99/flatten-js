# ADR 0002: Public surface of the two entries, and the members to hide

- Status: Proposed (2026-12-13). Section 1 implements a decision Alex already made (2026-12-05);
  sections 3 and 4 are candidate lists for Alex to decide.
- Date: 2026-12-13
- Milestone: P3.7 (2.0 working plan, phase 3)
- Deciders: Alex Bol

## Context

P3.7 deletes the `Flatten` registry (ADR 0001, section 1). That forces the question of where
the default `Flatten` object lives, and with it what each entry of the package exports.

ADR 0001, section 7 says internal members become `protected` or `@internal` in the TypeScript
port, and `stripInternal` removes them from the published declarations. It left the list to
this ADR.

What consumers use comes from `api/consumer-usage.md` (tscircuit, Readium, openwebcad) and an
audit of a private floor-plan consumer (`test/consumers/floorplan.js`).

## Decision

### 1. Two entries (implemented in P3.7)

| Entry | Exports |
| --- | --- |
| `@flatten-js/core` (`index.js`, `dist/main.*`) | Named exports only: the classes, `Utils`, `Errors`, `Distance`, `BooleanOperations`, `Relations`, `SmartIntersections`, `ray_shoot`, `parseWKT`, `isWktString` and the constants. No default export, no lowercase factories. |
| `@flatten-js/core/compat` (`src/compat/index.js`, `dist/compat.*`) | Every named export of the main entry, the lowercase factories (`point()`, `segment()`... `inversion()`), and the default `Flatten` object with every 1.x member, including `Flatten.DP_TOL` (get and set) and the 1.x `Flatten.Box`. |

- The compat entry re-exports the main entry's objects. The ESM and CJS builds put the shared
  code in one chunk (`dist/shared-index.*`) that both entries import, so `compat.Point ===
  main.Point` and shapes cross the entries (checked by `test/entries.js`).
- `dist/main.umd.js` is built from the compat entry: the script-tag global keeps its 1.x shape.
- `package.json` has an exports map with `.`, `./compat` and `./package.json`, and
  `"sideEffects": false`. The `module-sync` condition and the format matrix stay in P4.1 and P4.4.
- Types: `compat.d.ts` holds the 1.x typings (the `Flatten` namespace, `export =`).
  `index.d.ts` re-exports the members that the main entry exports at runtime from it, and the
  type-only names as types, so both entries name the same classes. Both stay hand-written until
  P3.14.
- The compat object is built in one expression marked `/* @__PURE__ */`, so a bundle that uses
  only named exports of the compat entry drops it (`compat: import { point }` is 5.6 kB brotli).

### 2. Distance result type

`distanceTo` returns a plain array `[dist, shortestSegment]` (ADR 0001, section 3a). There is no
runtime class to export. The TypeScript port (P3.9 to P3.13) exports a type alias, type only:

```ts
export type DistanceResult = [dist: number, shortestSegment: Segment];
```

### 3. Members to hide (proposed)

"Hidden" means: still there at runtime (no `#private`, which would cost speed and break 1.x code
that reaches in), but tagged `@internal` or declared `protected`, so they leave the generated
`.d.ts` (P3.14), the TypeDoc site (P5.2) and the api-extractor report (P4.6), and are not covered
by semver. Whole exports listed here leave the main entry and stay on the compat entry.

**A. Hide: pure implementation detail, no known consumer**

| Where | Members |
| --- | --- |
| Circle, Arc, Rect, Polygon, Multiline, PlanarSet | `distanceFrom()` (the call-back hook of ADR 0001, section 3): `protected` |
| Face | `_box`, `_orientation`, `setArcLength()`, `setOneEdgeArcLength()`, `merge_with_next_edge()`, `shapes2face()`; static `points2segments()`, `getSelfIntersections()` |
| Multiline | `setArcLength()`, `setOneEdgeArcLength()`, `splitEdgeShape()`, `getChain()` |
| Polygon | `_cutSingleIsland()`, `recreateFaces()`, `createFromArray()` |
| Edge | `bv`, `bvStart`, `bvEnd`, `overlap`; static `getOverlap()` (`setInclusion()`/`setOverlap()` already left Edge in P3.6 for `setEdgeInclusion()`/`setEdgeOverlap()` in `smart_intersections`) |
| CircularLinkedList (base of Face) | `setCircularLinks()` |
| Line | static `points2norm()` |
| Arc | static `arcSE()` |
| `Distance` | `minmax_tree()`, `minmax_tree_process_level()`, `minmax_tree_calc_distance()`, `box2box_minmax()`, `sort()`, `distanceToArray()` (the pair functions stay public) |
| `BooleanOperations` | `removeNotRelevantChains()`, `removeOldFaces()`, `restoreFaces()`, `BOOLEAN_UNION`, `BOOLEAN_INTERSECT`, `BOOLEAN_SUBTRACT` |
| `Utils` | `DECIMALS` (unused; the errors/utils review proposes removing it) |
| `Errors` | `CANNOT_INVOKE_ABSTRACT_METHOD` (the errors/utils review proposes dropping it) |
| every class | the `[Symbol.for('@flatten-js/core/kind')]` brand getter (ADR 0001, section 4): `@internal` |

Most of list A is already missing from the 1.x typings. These are declared there, so hiding them
is a type-level break for TypeScript users who call them: `Polygon.createFromArray()`,
`Polygon.recreateFaces()`, `Face.setArcLength()`, `Edge.bv`/`bvStart`/`bvEnd`, `Edge.getOverlap()`.

**B. Unsure: Alex to decide**

| Where | Members | For hiding | Against |
| --- | --- | --- | --- |
| `SmartIntersections` (main export) | whole object | Internals of the boolean operations; no known consumer | Exported by name since 1.x; moving it to compat only is a break for anyone who used it |
| `ray_shoot` (main export) | function | `polygon.contains(point)` covers it | Documented in 1.x; cheap to keep |
| Segment | `ps`, `pe` | `start`/`end` say the same (earlier proposal: hide) | The private floor-plan consumer reads `ps`/`pe` directly, and the 1.x docs show them. Recommend: keep public, document `start`/`end` as preferred |
| Box | `low`, `high`, `max`, `less_than`, `equal_to`, `comparable_less_than`, `output` | Interval-tree contract, not geometry | Anyone using `@flatten-js/interval-tree` with `Box` keys needs them typed |
| PlanarSet | `index` (the interval tree) | Implementation of `search`/`hit` | Gives access to tree queries that `PlanarSet` does not wrap |
| Edge | `arc_length` | Bookkeeping for `pointAtLength` | Cheap way to get the distance along the face |
| Polygon | `removeChain()`, `removeEndVertex()`, `rearrange()` | Low-level face surgery | Documented in 1.x |
| Segment, Arc | `definiteIntegral()`, `circularSegmentDefiniteIntegral()`, `circularSegmentArea()`, `breakToFunctional()` | Helpers of `area()` | Documented in 1.x; harmless |
| Segment | `distanceToPoint()` | Same as `distanceTo(point)` | Documented in 1.x |

**C. Stay public: used by known consumers**

`face.first`, `face.last`, `edge.next`, `edge.prev`, `edge.shape`, `edge.face`,
`edge.isSegment`/`isArc`, `polygon.faces`/`edges`, `addFace`, `deleteFace`, `face.orientation()`,
`Utils.EQ`/`EQ_0`/`getTolerance`/`setTolerance`, the `name` getter, `toJSON()`, `svg()`,
`Distance` pair functions, `BooleanOperations.unify/subtract/intersect/innerClip/outerClip/calculateIntersections`,
`Relations.*`, the constants.

### 4. Also open

- Whether the main entry should keep `Errors` as a class of static factories or switch to the
  `FlattenError` with a typed `code` (errors/utils review, awaiting Alex).
- `Flatten.Box` typings: `compat.d.ts` still declares the 2.0 `Box` under `Flatten.Box`, while
  the runtime value is the 1.x Box (open since P3.5).

## Consequences

- `import {Point}` drops from 21.6 kB to 5.6 kB brotli; the budgets in `.size-limit.json` are
  enforced in CI from P3.7.
- Code that imports the default `Flatten` object or a lowercase factory from `@flatten-js/core`
  must switch the import line to `@flatten-js/core/compat` (migration guide, step 1).
- Hiding (section 3) lands with the generated declarations (P3.14) and is frozen by the
  api-extractor report (P4.6). Until then the hand-written typings are unchanged.
