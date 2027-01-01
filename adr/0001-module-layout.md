# ADR 0001: Module layout without the global registry

- Status: Accepted (2026-12-12), amended 2026-12-13 (P3.3: section 3a; P3.5: sections 2 and 6; P3.6: section 2; P3.7: section 1)
- Date: 2026-12-12
- Milestone: P3.1 (2.0 working plan, phase 3)
- Deciders: Alex Bol

## Context

Every class in 1.x registers itself on a shared mutable object
(`Flatten.Point = Point` in `src/flatten.js`) and reaches other classes through
it (`new Flatten.Segment(...)`, `Flatten.Distance.point2line(...)`). On `next`
there are 733 `Flatten.` references in `src`.

The registry hides circular dependencies, but it has three costs:

1. **No tree-shaking.** Bundlers cannot see which classes a method uses, so
   `import {Point}` bundles about 20.65 kB brotli out of 21.19 kB for the whole
   library (`scripts/size/baseline.json`).
2. **Hidden load order.** Classes work only after `index.js` has run every
   registration. Importing one file directly gives `undefined` members.
3. **Two copies don't mix.** Internal checks use `instanceof Flatten.X`. When an
   app loads both the ESM and the CJS build (tscircuit/checks, a private
   floor-plan app under Node), shapes from one copy fail every check in the
   other.

The registry also explains why every class knows every other class: shape-pair
operations (`intersect`, `distanceTo`, `contains`, relations) are written as
`instanceof` ladders inside each class.

Phase 3 removes the registry in JavaScript first (P3.2 to P3.7), then renames
to TypeScript (P3.9 to P3.14). This ADR fixes the rules both steps follow.

## Decision

### 1. Direct imports, and only for what runs

- A module imports at runtime only what it **constructs or calls**.
- Everything a module only **names** (parameter types, return types, unions)
  is an `import type` (a JSDoc `@import` while the file is still JS). Type
  imports are erased and cost nothing in the bundle.
- `src/flatten.js` and every `Flatten.X = X` assignment are deleted (P3.7).
  `index.ts` only re-exports. No module has top-level side effects, and
  `package.json` declares `"sideEffects": false`.

_Amended in P3.7 (2026-12-13)._ Done: `src/flatten.js` is gone, `index.js` only re-exports, and
`package.json` declares `"sideEffects": false`. The default `Flatten` object and the lowercase
factories moved to the compat entry, `src/compat/index.js` (`@flatten-js/core/compat`), which
re-exports the main entry's classes. It is outside the groups: nothing in `src` and not
`index.js` may import it (`lint:deps`). The surface of both entries is ADR 0002.
- A base class never imports a subclass at runtime. Today `Shape.rotate`
  defaults `center` to `new Flatten.Point()`. Without the registry that becomes
  a load-time cycle (`point.js` extends `Shape`, `shape.js` imports `Point`).
  The default becomes `{x: 0, y: 0}`.
- Nothing reads the registry at module top level. The spike found four places
  that do (`line.js`: `let {vector} = Flatten`; `inversion.js`, `relation.js`,
  `parseWKT.js`: `const {Point, ...} = Flatten`). They only work today because
  `index.js` happens to load their targets first.

### 2. Module groups ranked bottom to top

Modules belong to ranked groups. A runtime import may point to the **same or a
lower** group, never a higher one.

| Rank | Group | Modules |
| --- | --- | --- |
| 0 | Leaves | `utils` (tolerance, `EQ`...), `constants`, `errors`, `kind` (brand checks), `attributes` (SVG attribute helper), `Matrix`, `Box`, `Vector` (P3.16), `LinkedList`, `CircularLinkedList`, `DE9IM`, `PlanarSet` (with the min-max distance tree) |
| 1 | Linear | `Shape`, `Point`, `Segment`, `Line`, `Ray`, their pair functions, and the shared helpers `uniquePoints`, `snapToSegmentEndpoints`, `isPointInSegmentBox`, `createLineFromRay`, `rayExitPoint`, `splitShapeByPoints` |
| 2 | Curves | `Circle`, `Arc` and their pair functions |
| 4 | Polygon | `Rect`, `Edge`, `Face`, `Polygon`, `Multiline`, `smart_intersections`, `boolean_op`, `relation`, `ray_shooting`, `Inversion`, `parseWKT` |

_Amended in P3.16 (2026-12-20)._ `Vector` is a math class, not a shape: it no longer extends
`Shape`, has no `translate()`, and its `transform()` applies only the linear part of the matrix. It
imports only `Matrix`, `errors`, `kind` and `utils`, so it moved to group 0. The class modules are
split by kind on disk: `src/math/` holds `Vector`, `Matrix`, `Box` and `Inversion`, `src/shapes/`
holds `Shape` and every shape class (with `Edge` and `Face`); `src/classes/` is gone. The directory
does not set the rank: `Inversion` sits in `src/math/` but builds circles and lines, so it stays in
group 4 (it is planned to move to its own package after 2.0).

_Amended in P3.5 (2026-12-13)._ The accepted version had `Rect` alone in group 3. But
`Rect.rotate()` and `Rect.transform()` return a `Polygon` (section 6), so `rect.js` imports
`polygon.js`, and a static import pulls the polygon group into any bundle that uses `Rect`
anyway. `Rect` therefore ranks with the polygon group, and group 3 is empty. Its pair code does
not need `Polygon`: the box pair functions of groups 1 and 2 work on any object with
`xmin..ymax`, and `Rect.distanceFrom()` walks the four sides. Only `rotate` and `transform`
build a `Polygon`. `lint:deps` allows `rect.js` exactly that one import from group 4.

_Amended in P3.6 (2026-12-13)._ Group 4 also holds the aggregating modules `distance` (the
`Distance` object) and `intersection` (the polygon and edge pair functions, re-exporting the lower
ones), and `distance_polygon`, the polygon pair functions of `Distance` (`point2edge`,
`point2polygon`, `shape2polygon`, `polygon2polygon`) that `Polygon` calls directly. Since P3.6 no
module in `src` reads the registry; `index.js` filled the default `Flatten` object until P3.7
deleted it. `lint:deps` checks that every module in `src` belongs to a group.

Inside a group, modules may import each other, as long as the import is used
only inside method bodies (never in `extends` or at top level). ESM resolves
such cycles safely. For example, `Point.distanceTo(point)` builds a `Segment`,
and `Segment` builds `Point`s.

What this buys:

| Import | Pulls in |
| --- | --- |
| `{Point}`, `{Segment}`, `{Line}` | groups 0 and 1 |
| `{Arc}`, `{Circle}` | groups 0 to 2 |
| `{Polygon}`, `{BooleanOperations}`, `{Rect}` | everything |
| `{Box}`, `{Matrix}` | that module only |

Known 1.x code that breaks the rule, fixed during P3.2 to P3.6:

- `Line.split(points)` builds a `Multiline` (group 4) only to cut the line and
  read the pieces back; the result is a plain array `[ray, segment..., ray]`.
  The cutting code already exists as `splitShapeByPoints` in `multiline.js`,
  together with the line-edge case of `Multiline.addVertex`. It moves to a
  group 1 helper (`src/algorithms/split.ts`) that both `Line.split` and
  `Multiline.split` call, so there is one implementation and no upward import.
  A static factory such as `Multiline.create()` would not help: calling it
  still imports the `Multiline` module.
- `Point`, `Segment`, `Line`, `Circle` and `Arc` handle a `Box` argument by
  building a `Polygon`. After the Box/Rect split (section 6) this case moves to
  `Rect`, which calls back (section 3). Done in P3.5.

The rule is enforced by a dependency-cruiser config in CI (`npm run
lint:deps`) that fails on an upward import or a cycle across groups.

### 3. Shape-pair dispatch: lower never imports higher

Each pair operation is a plain exported function in `src/algorithms`, named
after the pair: `segment2circle`, `intersectSegment2Arc`, and so on. It lives
in the group of the **higher-ranked** shape of the pair, and imports only what
it constructs.

A method on shape `A` receiving shape `B`:

- **B ranks lower or equal:** call the pair function directly.
- **B ranks higher:** call back, `b.op(a)`, and adapt the result. For
  `distanceTo`, reverse the returned segment. For `intersect`, return the same
  points. For relations, transpose the DE-9IM matrix.

```ts
// point.ts (group 1)
distanceTo(shape: AnyShape): [number, Segment] {
    if (isPoint(shape)) return point2point(this, shape);
    if (isSegment(shape)) return point2segment(this, shape);
    // Circle, Arc, Rect, Polygon... rank higher: ask them
    const [d, seg] = shape.distanceTo(this);
    return [d, seg.reverse()];
}
```

The order within a group follows the table (`Point < Segment < Line <
Ray`, `Circle < Arc`; `Vector` was first in group 1 until P3.16).

The naive call-back above allocates two extra segments (the higher class
reverses once, the caller reverses back). The spike measured that at +17% on
the mixed `distanceTo` bench. So the call-back goes through an internal hook
instead: each class has a protected `distanceFrom(lower)` that returns the pair
function's result oriented from the lower shape, with no reversal, and
`distanceTo` is built on it. The P3.6 bench gate checks that the cost is gone.

### 3a. Distance result: a labeled tuple, not a class

_Amended in P3.3 (2026-12-13)._ `distanceTo` keeps returning a plain array
`[dist, shortestSegment]`. The TypeScript port types it as a labeled tuple,
`[dist: number, shortestSegment: Segment]`, so editors show the names at no
runtime cost.

The accepted version of this section made the result a `DistResult` class
extending `Array`, with `dist` and `shortestSegment` getters. P3.3 measured it:
constructing an `Array` subclass costs about 100 ns in V8 against about 2 ns for
an array literal, and `distanceTo mixed` ran 2.4 times slower than 1.7.1. Every
pair function returns such a result, often several per call, so the cost can't
be hidden.

`Distance`, `Intersection`, `Relations` and `BooleanOperations` stay as named
objects in the public API. Each one collects its pair functions, so code that
calls `Distance.point2segment` keeps working. Importing one pulls in its whole
family, which is what such code expects. `Relations.intersect(a, b)` and
`a.intersect(b)` go through the same pair functions, so they cannot disagree.

### 4. Type identity: brand first, `instanceof` for users

Internal checks (`isPoint`, `isSegment`... in `src/utils/kind.ts`) read a
brand, not `instanceof`. Each check is its own function; the spike found that
building them from one factory (`const is = kind => s => ...`) makes V8 share
one megamorphic property lookup across all of them, which made `new Segment`
40% slower.

```ts
const KIND = Symbol.for('@flatten-js/core/kind');
class Segment extends Shape { get [KIND]() { return 'segment'; } }
const isSegment = (s: unknown): s is Segment => (s as any)?.[KIND] === 'segment';
```

`Symbol.for` returns the same symbol in every copy of the library, so shapes
from a second copy still dispatch correctly. Subclasses inherit the brand, so
`class MySegment extends Segment` is still treated as a segment. The `name`
getter stays for 1.x code. `instanceof` keeps its normal JavaScript meaning,
so it works only within one copy. The checks are exported from the main entry
(decided by Alex on 2026-12-22, issue #316): `isPoint(shape)` recognizes shapes
of every loaded 2.x copy, and packages built on core use it instead of
`instanceof`. `Symbol.hasInstance`, which would make `instanceof` read the
brand, was considered and not adopted.

Because core accepts shapes of another 2.x copy, possibly of another version, the
members it reads on its arguments keep their name and meaning through 2.x, and
core must not call a method added after 2.0 on an argument without a fallback.
3.0 changes the brand key. `reject1xShapes()` (`src/utils/legacy.ts`) throws
`Errors.SHAPE_FROM_1X` for a 1.x shape, which has no brand, where 2.x would
otherwise return `undefined` or ignore it.

### 5. One copy per app

The brand is a safety net. The real fix is to stop loading two copies:

- **ESM and CJS of one version.** The exports map points `module-sync` (Node
  20.19+ and 22.12+, Vitest, webpack), `module` (esbuild, Vite, Rollup) and `bun`
  at the ESM build, before `require`, so `require()` and `import` load the same
  file ([Node docs](https://nodejs.github.io/package-examples/04-cjs-esm-interop/shipping-esm-for-cjs)).
  Older Node versions fall back to CJS for `require()`. `npm run check:one-copy`
  tests Node. `bun build --target=node` still bundles both files. `engines`
  becomes `^20.19.0 || >=22.12.0` in P4.1, and P4.4 tests the other tools.
- **The same file loaded twice.** Vitest can load it once through Vite and once
  through Node (issue #316). No exports map prevents that; the brands cover it.
- **Tolerance.** It is one value per page or process, kept on `globalThis` under
  a `Symbol.for` key, so `setTolerance()` applies to every 2.x copy. A call with
  `{tolerance}` (P4.5) gets its own value as a parameter, passed down to every
  comparison; it never changes the shared one.
- **Two versions installed.** Packages built on core
  (`@flatten-js/spatial-graph` and downstream libraries) declare it as a
  `peerDependency`, never as a `dependency`: `^2.0.0` if they use `isPoint()` and
  the other checks, which 1.x does not have, otherwise `^1.6 || ^2`. The migration
  guide says so.

### 6. Box is a leaf; Rect is the shape

`Box` is the axis-aligned bounding box and the interval-tree `Interval`. It
moves to group 0 and depends on nothing:

- Kept: `xmin..ymax`, `width`, `height`, `merge`, `extend`, `set`, `clone`,
  `intersect` (boolean), `not_intersect`, `contains(box)`, `transform(m)`
  (bounding box of the transformed corners, computed on numbers), `svg()`, and
  the interval-tree hooks (`low`, `high`, `max`, `less_than`, `equal_to`,
  `comparable_less_than`, `output`).
- `low`/`high` return plain `{x, y}` objects, and the comparisons run on
  numbers.
- Removed: `contains(point)` and every shape method. `Box` no longer
  extends `Shape`. (`center` stays as a plain `{x, y}`, see below.)

`Rect` (group 4, see section 2) is the axis-aligned rectangle shape, `new
Rect(x, y, width, height)`. It has `toPoints`, `toSegments`, `contains`,
`intersect` (points), `distanceTo`, `svg`, relations and boolean operations.
`translate` and `scale` return a `Rect`. `rotate` and `transform` always return a
`Polygon`. `new Polygon(box)` and `new Polygon(rect)` both keep working.

_Added in P3.5 (2026-12-13)._

- `Box` keeps a `box` getter (a copy of itself), so a `Box` can still be an
  entry of a `PlanarSet`, and `toJSON()`, which returns the 1.x form
  `{xmin, ymin, xmax, ymax, name: "box"}`. `less_than`, `equal_to` and
  `comparable_less_than` compare the corners with the library tolerance, exactly
  as the 1.x `Point` comparisons did.
- `center` stays on `Box` and returns a plain `{x, y}` (decided 2026-12-15), so
  1.x code such as `polygon.box.center` keeps working where it only reads `x`
  and `y`.
- Shapes no longer accept a `Box` where they accept a shape. `distanceTo`,
  `intersect` and `Relations` throw `Errors.BOX_IS_NOT_A_SHAPE` ("Box is not a
  shape, use new Rect(box) instead"), decided 2026-12-15. `Rect.contains(box)`
  still takes a `Box`, as an extent test. The box pair functions
  (`intersectLine2Box` and so on) still take any `xmin..ymax` object, so
  `Line.svg(box)`, `Ray.svg(box)` and `Multiline.svg(box)` keep taking a `Box`
  as the drawing area.
- The default `Flatten` object keeps the 1.x class as `Flatten.Box` (and
  `Flatten.box`): a subclass of `Box` with the 1.x shape surface (`center`,
  `low`/`high` as `Point`s, `contains(shape)`, `distanceTo`, `toPoints`,
  `toSegments`, `translate`/`scale`/`transform` returning a box, `rotate`
  throwing). It carries the `rect` brand, so other shapes dispatch to it as to a
  `Rect` and return the 1.x results. It lives in `src/compat/` and moves to the
  compat entry with the rest of the default object (phase 4). The golden corpus
  builds its `box` shapes through it.
- What the compat class cannot restore: `shape.box` returns the 2.0 `Box`
  everywhere, also through `Flatten`. Its `center`, `low` and `high` are plain
  `{x, y}` objects, not `Point`s, and it has no shape methods. The migration
  guide lists it.

_Changed after 2.0.0-alpha.0 (2026-12-24, #327)._

- `contains(point)` is back: `Box.contains()` takes a `Box` or any `{x, y}`, which
  needs no shape class. It throws `Errors.UNSUPPORTED_SHAPE_TYPE` for any other
  shape, `Rect` included, instead of returning `false`.

### 7. Types

- `src/types.ts` declares `AnyShape` (a union of every shape class) and the
  shared argument types, imported with `import type` everywhere.
- Methods that return a shape of the receiver's class use `this`-typed helpers
  (P3.8: `create()` built on `this.constructor`), so subclasses get
  their own type back. Done in P3.8: every shape class, `Vector`, `Box`,
  `Matrix`, `Polygon` and `Multiline` has its own fixed-arity `create()`
  (`new this.constructor(...)`, one monomorphic construct site per class; the
  rest-parameter `create` on `Shape` is only the fallback), every such method builds its result with it, and each
  class always passes the same constructor arguments, so a subclass with
  another constructor overrides `create()` alone. Constructors keep their
  `arg.name === 'point'` checks: adding brand checks to the `Vector`
  constructor stopped V8 inlining it (2.2x slower vector arithmetic). `Face` and
  `Edge` stay library classes (decided), and the static `Arc.arcSE` returns
  the class it is called on.
- Results of another class (intersection points, the shortest segment of
  `distanceTo()`, `toArc()`, `middle()`, `Rect.rotate()`...) pass through one
  identity hook, `adopt(shape)`, on `Shape`, `Polygon` and `Multiline`
  (Template Method hook). A subclass overrides it, usually with one shared
  "family" function that maps library classes to its own. It needs no new
  imports: the default returns the shape unchanged. The receiver's `adopt()`
  applies; when it hands a pair to a higher-ranked argument (call-back), the
  argument's `adopt()` applies first. Getters and polygon edges and faces are
  not passed through it. Each class module keeps its own copy of the small
  helpers that call `adopt()`: one shared helper made the property read
  megamorphic (about 6% on `distanceTo` mixed and boolean operations).
- Generated declarations replace `index.d.ts` (done in P3.14). Internal members are
  tagged `@internal`, and `stripInternal` removes them from the published
  `.d.ts`. The list of hidden members is a separate decision (ADR 0002).
- The published types contain no `protected` or `private` members and no brand
  keys. Any of these makes TypeScript treat the same class from a second copy as
  a different type, even in an identical version. So the brand getters are
  `@internal`, and the subclassing hooks `create()` and `adopt()` are public
  (`test/types/two-copies.test-d.ts`). Two versions whose public types differ can
  still clash; section 5 covers that.

## Consequences

**Good**

- `import {Point}` drops from the whole library (21.7 kB brotli) to groups 0
  and 1 (5.4 kB in the spike). P3.7 sets enforced size-limit budgets.
- Each file states its real dependencies, so reading one file tells you (or an
  agent) what it touches.
- Mixed ESM/CJS loading and duplicate copies stop breaking dispatch.
- `shape.intersect()` and `Relations.intersect()` share one implementation.

**Costs**

- Every class file changes. The golden suite must stay identical through
  P3.2 to P3.7. The Box/Rect split and the other breaking changes land after
  that, in their own PRs, each with a reviewed golden diff.
- Call-back dispatch adds one method call for upward pairs. The bench job
  checks it.
- The `module-sync` condition raises the minimum Node from `>=20` to
  `^20.19 || >=22.12`.

**Breaking for users** (also listed in the migration guide)

- Box loses its shape methods. `Rect` replaces it as a shape.
- `Box.low`/`high` are no longer `Point`s.
- Errors from a second copy can no longer be caught by `instanceof` against
  the first copy. Match on `err.code` instead (errors ADR to follow).

## Alternatives considered

- **Keep the registry, lazy getters.** This fixes load order only. Bundlers
  still can't tree-shake. Rejected.
- **Register pair functions into a shared table at load time.** This puts side
  effects in every module, so `sideEffects: false` would be false, and
  tree-shaking would drop registrations. Rejected.
- **Free functions only (`distance(a, b)`) and drop the methods.** Tree-shakes
  best, but breaks almost every 1.x call site. Rejected for 2.0.
- **`instanceof` everywhere, accept two copies.** This is what 1.x does today.
  It causes real bugs (tscircuit/checks). Rejected.

## Spike results (2026-12-12)

The spike rebuilt groups 0 and 1 (`Shape`, `Matrix`, `Vector`, `Point`,
`Segment`, `Line`, `Ray`, errors) without the registry, split the linear pair
functions out of `distance.js` and `intersection.js`, added brands to every
class, and kept a temporary registration shim in `index.js` for the rest. It is
not merged; the patch is kept with the 2.0 project files.

- **Tests:** all 1,591 tests and the fast golden tier pass unchanged.
- **Size** (esbuild, minified, importing the class module directly; the P3.7 sizes with
  size-limit are in `scripts/size/README.md`):

  | Import | 1.7.1 | Spike |
  | --- | --- | --- |
  | `{Point}` | 95.3 kB min / 21.7 kB brotli | 20.8 kB min / 5.4 kB brotli |
  | `{Segment}` | 95.3 kB / 21.7 kB | 20.8 kB / 5.4 kB |
  | `{Vector}` | 95.3 kB / 21.7 kB | 4.5 kB / 1.5 kB |
  | `{Matrix}` | 95.3 kB / 21.7 kB | 2.2 kB / 0.9 kB |

  `{Point}` still carries `Box` and the shared `flatten.js` object, which go
  away with the Box split and P3.7. Moving the min-max distance tree into
  `PlanarSet` (shapes call `set.distanceTo(shape)` back) took the interval
  tree, 8.6 kB minified, out of `{Point}`.
- **Speed** (bench, paired against 1.7.1 on the same machine, 2 runs):
  everything is at or under 1.0 (`polygon.intersect` 0.85-0.88, `new Segment`
  0.83), except `distanceTo mixed` at 1.17. That is the double reversal in the
  call-back, which section 3 removes.
- **Found along the way:** the four top-level registry reads (section 1), and
  the shared brand-check feedback (section 4).

P3.7 budgets, to confirm once the Box split lands: `{Point}` under 5 kB brotli,
`{Matrix}` under 1 kB, full bundle no larger than 1.7.1.

_P3.7 result (2026-12-15, after rebasing on #303, size-limit, brotli):_ `{Matrix}` 0.96 kB meets its budget. `{Point}` is
5.61 kB, over the 5 kB target: `Point` carries `Segment` (`distanceTo`), the linear pair functions
and the brand checks. The full bundle is 21.66 kB against 21.19 kB for 1.7.1 (+2.2%, code added in P3.3 to P3.6:
`Rect`, the brand checks, the call-back hooks). The enforced limits sit about 3% above the P3.7 sizes; getting
`{Point}` under 5 kB is left for P3.15 if it matters.
