# ADR 0001: Module layout without the global registry

- Status: Proposed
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
- A base class never imports a subclass at runtime. Today `Shape.rotate`
  defaults `center` to `new Flatten.Point()`. Without the registry that becomes
  a load-time cycle (`point.js` extends `Shape`, `shape.js` imports `Point`).
  The default becomes "origin" computed from numbers.

### 2. Module groups ranked bottom to top

Modules belong to ranked groups. A runtime import may point to the **same or a
lower** group, never a higher one.

| Rank | Group | Modules |
| --- | --- | --- |
| 0 | Leaves | `utils` (tolerance, `EQ`...), `constants`, `errors`, `Matrix`, `Box`, `LinkedList`, `CircularLinkedList`, `DE9IM` |
| 1 | Linear | `Shape`, `Vector`, `Point`, `Segment`, `Line`, `Ray` and their pair functions |
| 2 | Curves | `Circle`, `Arc` and their pair functions |
| 3 | Rect | `Rect` |
| 4 | Polygon | `Edge`, `Face`, `Polygon`, `Multiline`, `PlanarSet`, `smart_intersections`, `boolean_op`, `relation`, `ray_shooting`, `Inversion` |

Inside a group, modules may import each other, as long as the import is used
only inside method bodies (never in `extends` or at top level). ESM resolves
such cycles safely. For example, `Point.distanceTo(point)` builds a `Segment`,
and `Segment` builds `Point`s.

What this buys:

| Import | Pulls in |
| --- | --- |
| `{Point}`, `{Segment}`, `{Line}` | groups 0 and 1 |
| `{Arc}`, `{Circle}` | groups 0 to 2 |
| `{Polygon}`, `{BooleanOperations}` | everything |
| `{Box}`, `{Matrix}` | that module only |

Known 1.x code that breaks the rule, fixed during P3.2 to P3.6:

- `Line.split(points)` builds a `Multiline` (group 4). It will build the ray,
  segments and ray directly.
- `Point`, `Segment`, `Line`, `Circle` and `Arc` handle a `Box` argument by
  building a `Polygon`. After the Box/Rect split (section 6) this case moves to
  `Rect`, which calls back (section 3).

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

The order within a group follows the table (`Vector < Point < Segment < Line <
Ray`, `Circle < Arc`).

`Distance`, `Intersection`, `Relations` and `BooleanOperations` stay as named
objects in the public API. Each one collects its pair functions, so code that
calls `Distance.point2segment` keeps working. Importing one pulls in its whole
family, which is what such code expects. `Relations.intersect(a, b)` and
`a.intersect(b)` go through the same pair functions, so they cannot disagree.

### 4. Type identity: brand first, `instanceof` for users

Internal checks (`isPoint`, `isSegment`... in `src/utils/kind.ts`) read a
brand, not `instanceof`:

```ts
const KIND = Symbol.for('@flatten-js/core/kind');
class Segment extends Shape { get [KIND]() { return 'segment'; } }
const isSegment = (s: unknown): s is Segment => (s as any)?.[KIND] === 'segment';
```

`Symbol.for` returns the same symbol in every copy of the library, so shapes
from a second copy still dispatch correctly. Subclasses inherit the brand, so
`class MySegment extends Segment` is still treated as a segment. The `name`
getter stays for 1.x code. `instanceof` keeps working for users within one
copy, and the docs recommend it.

### 5. One copy per app

The brand is a safety net. The real fix is to stop loading two copies:

- **ESM and CJS of one version.** Add the `module-sync` export condition
  pointing at the ESM build, with CJS as the fallback. On Node 20.19+ and
  22.12+, `require()` and `import` then load the same file
  ([Node docs](https://nodejs.github.io/package-examples/04-cjs-esm-interop/shipping-esm-for-cjs)).
  `engines` becomes `^20.19.0 || >=22.12.0`. P4.1 writes the exports map, and
  P4.4 tests it on Node, Vitest, Jest and Bun.
- **Two versions installed.** Packages built on core
  (`@flatten-js/spatial-graph` and downstream libraries) declare it as a
  `peerDependency` with `^1.6 || ^2`, never as a `dependency`. The migration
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
- Removed: `center`, `contains(point)` and every shape method. `Box` no longer
  extends `Shape`.

`Rect` (group 3) is the axis-aligned rectangle shape, `new Rect(x, y, width,
height)`. It has `toPoints`, `toSegments`, `contains`, `intersect` (points),
`distanceTo`, `svg`, relations and boolean operations. `translate` and `scale`
return a `Rect`. `rotate` and `transform` always return a `Polygon`.
`new Polygon(box)` and `new Polygon(rect)` both keep working.

### 7. Types

- `src/types.ts` declares `AnyShape` (a union of every shape class) and the
  shared argument types, imported with `import type` everywhere.
- Methods that return a shape of the receiver's class use `this`-typed helpers
  (P3.8: protected `create()` built on `this.constructor`), so subclasses get
  their own type back.
- Generated declarations replace `index.d.ts` (P3.14). Internal members are
  `protected` and tagged `@internal`, and `stripInternal` removes them from the
  published `.d.ts`. The list of hidden members is a separate decision (ADR
  0002).

## Consequences

**Good**

- `import {Point}` drops from the whole library to groups 0 and 1. The spike
  measures the actual number, and P3.7 sets it as an enforced size-limit
  budget.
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

## Open points for the spike

- Confirm that groups 1 and 2 have no hidden upward imports in `distance.js`
  and `intersection.js`.
- Measure `import {Point}`, `{Segment}`, `{Arc}` and `{Polygon}`, and propose
  the P3.7 budgets.
- Check the bench for the call-back cost on upward pairs.
