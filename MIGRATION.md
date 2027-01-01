# Migrating from flatten-js 1.x to 2.0

This guide lists what changed from 1.7.1 and what to do about it. The examples are run as tests
(`test/migration/`). Plain bug fixes are in the [release notes](https://github.com/alexbol99/flatten-js/releases), and
here only if code that worked around the bug has to change.

2.0 needs Node.js 20 or newer. The `<script>` bundle (`dist/main.umd.js`) is still published and keeps the
1.x global object, with the behavior changes below. In `const {Point, Box} = window['@flatten-js/core']`, `Box` is now the
2.0 bounding box: see [Box and Rect](#box-and-rect).

## Upgrade steps

1. Install 2.0. Until the final release it is under the `next` tag: `npm install @flatten-js/core@next`.
2. Run `npm ls @flatten-js/core`. If another package brings in 1.x, its shapes cannot be mixed with 2.x
   shapes: see [Two copies of the library](#two-copies-of-the-library).
3. Fix the imports. The [codemod](#codemod) does this for you; for what it changes, see
   [Default import and factories](#default-import-and-factories-flatten-jscorecompat).
   Code that uses only named classes, such as `import {Point, Polygon} from '@flatten-js/core'`, has nothing to change
   here.
4. If you pass a `Box` to a shape method, or call shape methods on it, use `Rect`: see [Box and Rect](#box-and-rect).
5. If you call boolean operations, check that both polygons are wound the same way. 2.0 throws where 1.x returned
   a wrong result: see [Boolean operations and relations](#boolean-operations-and-relations).
6. If you catch errors of the library by type or message, see [Errors](#errors).
7. If you extend the classes, read [Your own subclasses](#your-own-subclasses).
8. If you use `Inversion`, see [Inversion](#inversion).
9. Run the type checker and your tests, then look up what fails in [Smaller changes](#smaller-changes),
   [TypeScript](#typescript) and [Hidden from the typings](#hidden-from-the-typings).

Tests that compare text or whole objects can also fail because of [SVG output](#svg-output) and the new `box` of an
empty polygon.

A few changes give another result without an error, so check them even if your tests pass: `circle.transform()` now
scales the radius, `arc.sortPoints()` sorts along the arc, and `circle.contains()` counts touching from inside. They are
in [Smaller changes](#smaller-changes).

## Codemod

A [jscodeshift](https://github.com/facebook/jscodeshift) transform in the package does the mechanical part of the
migration. Install 2.0, commit your work, and run it on your source folder (`src` here):

```sh
npx jscodeshift -t node_modules/@flatten-js/core/codemod/v2.cjs --extensions=js,jsx,mjs,cjs,ts,tsx,mts,cts src
```

Add `--dry --print` to see the result without changing files. The codemod changes:

| Before | After |
| --- | --- |
| `import {point, segment} from '@flatten-js/core'` | `import {Point, Segment} from '@flatten-js/core'` |
| `segment(point(0, 0), point(4, 0))` | `new Segment(new Point(0, 0), new Point(4, 0))` |
| `import Flatten from '@flatten-js/core'` | `import * as Flatten from '@flatten-js/core'` |
| `Flatten.point(1, 2)` | `new Flatten.Point(1, 2)` |
| `const {point} = Flatten` | `const {Point} = Flatten` |
| `Flatten.DP_TOL` (reading it) | `Flatten.Utils.getTolerance()` |

It handles every factory, renamed imports, `require()` and types such as `Flatten.Polygon`. If the file already has
another `Point`, the class is imported under another name, such as `FlattenPoint`.

Where the main entry of 2.0 has no equivalent, the import moves to `@flatten-js/core/compat`, so the code keeps
working, and the codemod prints the file and the line. This happens when

- a factory is used as a value: `coordinates.map(point)`;
- the whole `Flatten` object is passed on, or `Flatten.DP_TOL` is assigned;
- the code creates a `Flatten.Box`, which is a shape in 1.x (see [Box and Rect](#box-and-rect)).

It also prints the lines that use the named `Box` export: that one is the 2.0 bounding box, so check whether the code
needs a `Rect`, and the lines that use [`Inversion`](#inversion), which it leaves as they are. The other changes in this guide are not automated. The codemod does not read `.vue` or `.svelte`
files. Lines get a little longer, so run your formatter afterwards.

## Default import and factories: `@flatten-js/core/compat`

The main entry has named exports only. The default `Flatten` object and the lowercase factories
(`point()`, `segment()`, `circle()`...) moved to the compat entry. Switching the import line is
enough; both entries share the same classes, so shapes from one work with the other.

| 1.x | 2.0 |
| --- | --- |
| `import Flatten from '@flatten-js/core'` | `import Flatten from '@flatten-js/core/compat'` |
| `import {point, segment} from '@flatten-js/core'` | `import {point, segment} from '@flatten-js/core/compat'`, or `new Point(...)`, `new Segment(...)` from the main entry |
| `const Flatten = require('@flatten-js/core')` with `Flatten.point(...)` | `require('@flatten-js/core/compat')` |
| `import {Point, Polygon} from '@flatten-js/core'` | unchanged |
| `Inversion`, `inversion()` | in neither entry: see [Inversion](#inversion) |

```js
import Flatten, {point, segment} from '@flatten-js/core/compat';
import {Point, Polygon} from '@flatten-js/core';

const s = segment(point(0, 0), point(4, 0));
s instanceof Flatten.Segment;            // true
point(1, 1) instanceof Point;            // true: the same class as the main entry's
new Flatten.Polygon([[0, 0], [4, 0], [4, 4]]) instanceof Polygon;  // true
```

## Box and Rect

In 1.x, `Box` was both the bounding box of every shape and a rectangle shape. In 2.0 it is split:

- **`Box`** is only the axis-aligned bounding box: the `box` of every shape and the key of
  `PlanarSet`. It depends on no other class.
- **`Rect`** is the new rectangle shape: `new Rect(x, y, width, height)`.

| 1.x | 2.0 |
| --- | --- |
| `new Box(xmin, ymin, xmax, ymax)` used as a shape | `new Rect(xmin, ymin, xmax - xmin, ymax - ymin)` or `new Rect(box)` |
| `segment.intersect(box)`, `point.distanceTo(box)`, `Relations.relate(x, box)` | Same calls with `new Rect(box)`. With a `Box` they throw `Box is not a shape, use new Rect(box) instead` |
| `box.contains(point)`, `box.contains(otherBox)` | unchanged, and a plain `{x, y}` works too |
| `box.contains(segment)` and other shapes | `new Rect(box).contains(shape)`. `box.contains(shape)` throws `Unsupported shape type` |
| `box.distanceTo(shape)`, `box.toPoints()`, `box.toSegments()` | `new Rect(box).distanceTo(shape)` and so on |
| `box.center` is a `Point` | `box.center` is a plain `{x, y}`: reading `x`/`y` and passing it to `rotate` work; for anything that takes a `Point` or a shape use `new Point(box.center)`, for example `shape.distanceTo(new Point(box.center))` |
| `box.low`, `box.high` are `Point`s | plain `{x, y}` objects |
| `box.translate(v)`, `box.scale(sx, sy)`, `box.transform(m)` return a box | `box.transform(m)` still returns the bounding box. `rect.translate` and `rect.scale` return a `Rect`; `rect.rotate` and `rect.transform` return a `Polygon` |
| `box.rotate()` throws | `new Rect(box).rotate(angle, center)` returns a `Polygon` |
| `new Polygon(box)` | unchanged, and `new Polygon(rect)` works too |
| `new Box()` (and the `box` of an empty polygon) has `undefined` coordinates | It is an empty box: `xmin = ymin = Infinity`, `xmax = ymax = -Infinity`, `box.isEmpty` is `true`, `width`/`height` are 0. Test `box.isEmpty` instead of `box.xmin === undefined`. In JSON, Infinity becomes `null` |

`shape.box` (for example `polygon.box`) always returns the 2.0 `Box`, also when you use the default
`Flatten` object. The default object keeps the 1.x class only as `Flatten.Box` / `Flatten.box`, for
boxes that your code creates itself. The named export `Box` is the 2.0 `Box` on both entries, so
`import {Box} from '@flatten-js/core/compat'` does not give you the 1.x class.

```js
import {Box, Point, Polygon, Rect, Segment} from '@flatten-js/core';

const polygon = new Polygon([[0, 0], [4, 0], [4, 2]]);
const box = polygon.box;                 // Box {xmin: 0, ymin: 0, xmax: 4, ymax: 2}
const {x, y} = box.center;               // 2, 1

const rect = new Rect(box);              // Rect {x: 0, y: 0, width: 4, height: 2}
const segment = new Segment(new Point(1, -1), new Point(1, 3));
segment.intersect(rect);                 // two points, as segment.intersect(box) in 1.x
new Point(6, 1).distanceTo(rect)[0];     // 2
rect.contains(new Point(1, 1));          // true
```

## Vector is a math class, not a shape

In 1.x, `Vector` extended `Shape`, so it had `translate()`, and `transform(matrix)` added the
matrix translation to it as if it were a point. A vector is a direction and a length with no
position, so in 2.0 `Vector` no longer extends `Shape`:

| 1.x | 2.0 |
| --- | --- |
| `vector instanceof Shape` is `true` | `false`. `Vector` is not in the `AnyShape` type either |
| `vector.translate(dx, dy)` returns a moved vector | removed: translating does not change a vector. Use `vector.add(other)` to add vectors |
| `vector.transform(matrix)` applies the full matrix, translation included | applies only the linear part (`a`, `b`, `c`, `d`); `tx` and `ty` are ignored. For the 1.x result use `new Vector(...matrix.transform([v.x, v.y]))` |
| `vector.rotate(angle, center)` throws unless `center` is (0,0) | `vector.rotate(angle)`: always around the origin, there is no `center` parameter (a second argument is ignored) |
| `vector.scale(sx, sy)`, `vector.toJSON()` | unchanged |
| `vector.svg()` and `vector.box` throw "Abstract method cannot be invoked" | removed |
| A vector passed to a shape method (`distanceTo`, `intersect`, `contains`, `Relations.relate`...) returns `undefined` or fails with a `TypeError` | throws `Errors.UNSUPPORTED_SHAPE_TYPE` ("Unsupported shape type") |

Points and shapes still accept a vector where they take one: `shape.translate(vector)`,
`point.translate(vector)`, `new Line(point, vector)`, `new Ray(point, vector)` and
`matrix.translate(vector)` are unchanged.

```js
import {Matrix, Point, Vector} from '@flatten-js/core';

const v = new Vector(1, 2);
const m = new Matrix().translate(10, -5).rotate(Math.PI / 2);
v.transform(m);                          // Vector {x: -2, y: 1}: the rotation only
new Point(0, 0).translate(v);            // Point {x: 1, y: 2}: shapes still move by a vector
```

## Your own subclasses

In 1.x, `clone()`, `translate()`, `rotate()`, `split()` and the other methods returned the library class, also when
you called them on a subclass. In 2.0 they return your subclass. They build the result with
`new this.constructor(...)` and the arguments of the library class, for example `(x, y)` for a point.

- **A subclass with the constructor of its base class** needs no change.
- **A subclass with another constructor must override `create()`.** Otherwise these methods call your constructor with
  the wrong arguments, which can throw or build a wrong shape.
- **Extra fields are not copied.** Copy them in `create()` if the new shape should keep them.

```js
import {Point} from '@flatten-js/core';

class NamedPoint extends Point {
    constructor(label, x, y) {
        super(x, y);
        this.label = label;
    }
    create(x, y) {
        return new NamedPoint(this.label, x, y);
    }
}

new NamedPoint('A', 1, 2).translate(3, 0);   // NamedPoint {x: 4, y: 2, label: 'A'}
```

Results of another class, such as the points of `segment.intersect(line)`, are still library classes. To get your own
classes there too, override `adopt(shape)`: every such result passes through it. Getters (`start`, `end`, `center`,
`box`, `vertices`) and the edges and faces of a polygon do not.

If your subclass already has a method called `create` or `adopt`, rename it.

## Boolean operations and relations

The orientation of a polygon is the direction its outer faces are wound: `polygon.orientation()`.

| 1.x | 2.0 |
| --- | --- |
| `BooleanOperations.unify()`, `subtract()`, `intersect()`, `innerClip()` and `outerClip()` do not check the orientation of the polygons: a clockwise operand with a counterclockwise one usually gives a wrong result, often an empty polygon | throw `Errors.OPPOSITE_POLYGON_ORIENTATION` when the outer faces of the operands have opposite orientation. Call `polygon.reverse()` on one of them first (it changes the polygon itself; use `polygon.clone().reverse()` to keep the original) |
| A boolean operation or relation on a polygon that has clockwise and counterclockwise islands gives a wrong result | throws `Errors.DIFFERENT_FACE_ORIENTATION`. Call `face.reverse()` on the islands (and their holes) that differ. `parseWKT()` returns such a polygon for a `MULTIPOLYGON` whose parts are wound differently |
| `Relations` and `polygon.contains(otherPolygon)` can be wrong for polygons with opposite orientation: two equal squares are not `equal` | the answer does not depend on orientation |
| `Relations.relate(line, circle)` (also with a rect or a polygon) holds the cut polygon itself in `E2I` (`I2E` with the arguments swapped), so `de9im.toString()` shows `*` there | holds `[polygon]` (`[]` if empty), an array like every other cell; `toString()` shows `T` or `F` there. The predicates (`intersect`, `touch`, `inside`...) are unchanged |
| A boolean operation or `polygon.cut()` that loses track of an edge fails with a `TypeError` | throws `Errors.CANNOT_COMPLETE_BOOLEAN_OPERATION`, the error it throws for other failures |
| `polygon.cut(multiline)` with a multiline that crosses or touches itself (a closed one too) can run forever or return wrong parts | throws `Errors.OPERATION_IS_NOT_SUPPORTED`, also when the crossing is outside the polygon |
| `polygon.isValid()` and `face.isSimple()` return `false` for a face that touches itself at a point, and `polygon.cut()` drops the whole island then | return `true`, and `cut()` keeps the island. Edges that cross or overlap are still not valid |

```js
import {BooleanOperations, Polygon} from '@flatten-js/core';

const a = new Polygon([[0, 0], [4, 0], [4, 4], [0, 4]]);
const b = new Polygon([[2, 2], [2, 6], [6, 6], [6, 2]]);       // wound the other way
if (a.orientation() !== b.orientation()) b.reverse();
BooleanOperations.unify(a, b).area();                          // 28
```

## Errors

Every error that the library throws now has a `code`, equal to the name of the member of `Errors`. Use it instead of
comparing messages; the messages have not changed. `isFlattenError()` tells these errors from all others, also those
of another 2.x copy.

| 1.x | 2.0 |
| --- | --- |
| `Errors.ILLEGAL_PARAMETERS` is a `ReferenceError` | It is a `TypeError`. Code that checks `error instanceof ReferenceError` or `error.name` must change |
| `error.message === 'Zero division'` | still works; `error.code === 'ZERO_DIVISION'` is better |
| `parseWKT()` throws an error that is not in `Errors` for an empty geometry such as `POINT EMPTY` | throws `Errors.EMPTY_GEOMETRY`, with the same message |

```js
import {BooleanOperations, isFlattenError} from '@flatten-js/core';

function unify(a, b) {
    try {
        return BooleanOperations.unify(a, b);
    } catch (error) {
        if (!isFlattenError(error) || error.code !== 'OPPOSITE_POLYGON_ORIENTATION') throw error;
        return BooleanOperations.unify(a, b.clone().reverse());
    }
}
```

In TypeScript the types are `FlattenError` and `FlattenErrorCode`.

## SVG output

`svg()` returns the same text as before, except for:

| 1.x | 2.0 |
| --- | --- |
| Attribute values are written as they are, so a `"` or `<` in a value breaks the markup | `&`, `<`, `>` and `"` are escaped. Do not escape values yourself, or they are escaped twice |
| `{viewBox: ...}` is written as `view-box` | SVG's own camelCase attributes, such as `viewBox` and `preserveAspectRatio`, keep their names. Other names are still converted: `strokeWidth` becomes `stroke-width` |
| `{stroke: null}` writes `stroke="black"` | leaves `stroke` out |
| `point.svg({r: 5})` writes the `r` attribute twice | writes it once |
| `ray.svg(box)` returns an empty string when the ray starts outside the box or on its side | draws the part of the ray inside the box |

## Matrix from a 3x3 array or a DOMMatrix

New in 2.0: besides `new Matrix(a, b, c, d, tx, ty)`, the constructor (and the compat
`matrix()` factory) accepts

- a 3x3 array of rows, as `matrix.toMatrix3x3()` returns it;
- an object `{a, b, c, d, e, f}`, where `e` and `f` are the translation: a `DOMMatrix`, or a matrix of the
  `transformation-matrix` package.

It throws `Errors.ILLEGAL_PARAMETERS` if a number is missing or the last row is not `[0, 0, 1]`.

```js
import {Matrix} from '@flatten-js/core';

new Matrix([[1, 0, 10], [0, 1, 20], [0, 0, 1]]);        // Matrix {a: 1, b: 0, c: 0, d: 1, tx: 10, ty: 20}
new Matrix({a: 1, b: 0, c: 0, d: 1, e: 10, f: 20});     // the same
```

This replaces `matrix.fromMatrix3x3()`, which is removed: write `new Matrix(matrix3x3)` instead of
`new Matrix().fromMatrix3x3(matrix3x3)`.

## Inversion

The class `Inversion` and the factory `inversion()` are no longer in `@flatten-js/core`, in `@flatten-js/core/compat` or
in the `<script>` bundle. They move to a separate package, `@flatten-js/inversion`, where the class has the same methods:

| 1.x | 2.0 |
| --- | --- |
| `import {Inversion} from '@flatten-js/core'` | `import {Inversion} from '@flatten-js/inversion'` |
| `inversion(circle)`, `Flatten.inversion(circle)` | `new Inversion(circle)` |

`@flatten-js/inversion` is not on npm yet. Until it is published, code that uses `Inversion` has to stay on 1.x.

## Per-call tolerance

New in 2.0, nothing to migrate: every method and function that compares numbers takes an optional last
argument `{tolerance}`. It applies to that call only, so code that needs another tolerance no longer has
to change the global one with `Utils.setTolerance()` and restore it afterwards.

```js
import {BooleanOperations, Point, Relations, Segment, Utils} from '@flatten-js/core';

const segment = new Segment(new Point(0, 0), new Point(10, 0));
segment.contains(new Point(5, 0.001));                              // false, the default tolerance is 1e-6
segment.contains(new Point(5, 0.001), {tolerance: 0.01});           // true

BooleanOperations.unify(polygon1, polygon2, {tolerance: 1e-4});
Relations.relate(polygon1, polygon2, {tolerance: 1e-4});
Utils.EQ(1, 1.001, {tolerance: 0.01});                              // true
```

- It covers `equalTo`, `contains`, `intersect`, `distanceTo`, the other methods that compare (`on`,
  `split`, `cut`, `isValid`...), `Relations`, `BooleanOperations`, `ray_shoot` and the comparisons of `Utils`.
- Without the option, or with `{}`, a call uses the library tolerance, as before.
- The tolerance must be a positive number, otherwise the call throws `Errors.ILLEGAL_PARAMETERS`.
- `rect.contains(point)` compares exactly by default; with the option it accepts points outside the
  rectangle by up to the tolerance.
- Constructors, `transform()`, getters and the methods of `Box` do not take it. For example, `arc.sweep` still uses the library
  tolerance to decide that an arc is a full circle.

In TypeScript the type of the argument is `ToleranceOptions`.

## Two copies of the library

An app can load flatten-js twice: a dependency installs its own version, or a test runner loads the
same file twice. Two 2.x copies work together: every operation accepts shapes of the other copy, and
they share one tolerance. `instanceof` still works only within one copy, so use the type checks
exported from the main entry:

| 1.x | 2.0 |
| --- | --- |
| `shape instanceof Point` | `isPoint(shape)` |
| `shape instanceof Segment`, `Polygon`... | `isSegment(shape)`, `isPolygon(shape)`... |

```js
import {Point, isPoint, isSegment} from '@flatten-js/core';

isPoint(new Point(1, 2));                // true, also for a point of another 2.x copy
isSegment(new Point(1, 2));              // false
```

The checks exist for every class: `isPoint`, `isVector`, `isSegment`, `isLine`, `isRay`, `isCircle`,
`isArc`, `isBox`, `isRect`, `isEdge`, `isFace`, `isMultiline`, `isPolygon`, `isPlanarSet`, `isMatrix`.
A subclass counts as its library class. The 1.x box of the compat entry (`Flatten.Box`) is a
rectangle shape, so `isRect` recognizes it and `isBox` does not.

1.x and 2.x shapes cannot be mixed. A 2.x operation that gets a 1.x shape throws
`Errors.SHAPE_FROM_1X`; a 1.x operation that gets a 2.x shape still fails as 1.x does, often by
returning `undefined`. Run `npm ls @flatten-js/core` to find a second version. A library built on
flatten-js should list it in `peerDependencies`, not in `dependencies`; the range is `^2.0.0` if it
uses the checks above, because 1.x does not export them.

## Smaller changes

| 1.x | 2.0 |
| --- | --- |
| `ray.split(ray.start)` returns `[ray]`, the ray itself | returns `[copy]`, a new ray equal to it, like every other split result |
| `circle.center` returns the circle's own `pc` point, so changing it moves the circle | returns a copy, like `arc.center`; use `circle.pc` to reach the point itself |
| `arc.distanceTo(line)` and `line.distanceTo(arc)` throw a TypeError when the circle point nearest to the line is outside the arc, and return the shortest segment reversed when it is on the arc | return the distance to the nearest arc end in the first case, and the segment from the receiver to the argument in both, like every other `distanceTo` |
| `circle.transform(matrix)` keeps the radius, whatever the scale of the matrix is | scales the radius too, like `arc.transform()` |
| `arc.transform(matrix)` keeps the direction of the arc when the matrix swaps x and y, so the result is the other part of the circle | reverses the direction, as for the other reflections |
| `transform(matrix)` and `scale(sx, sy)` with an uneven scale or a skew return a circle or an arc, although the result is an ellipse; so do polygons and multilines that contain arcs. Only `circle.scale()` throws | all throw `Errors.OPERATION_IS_NOT_SUPPORTED`. Shapes made of segments scale in any way, as before |
| `new Multiline(json)` throws for the JSON that `multiline.toJSON()` writes; `new Ray(json)` and `new Ray(ray)` return the default ray | build the same multiline or ray, as `Polygon`, `Segment`, `Arc` and `Line` do |
| `parseWKT()` of several `LINESTRING` records on separate lines returns the edges of all the lines | returns one `Multiline` per record (`Multiline[]`), as the 1.x typings said |
| `arc.sortPoints(points)` sorts by the angle from 0 to 2π, whatever the start and the direction of the arc are | sorts from the start of the arc to its end, as documented. Remove your own correction of the order if you have one, such as `reverse()` for clockwise arcs |
| `circle.contains(shape)` returns `undefined` for a rect, a polygon or a multiline | supports them (true when every corner or edge is inside the circle or on it); returns `false` for a line or a ray, throws `Errors.BOX_IS_NOT_A_SHAPE` for a `Box` and `Errors.UNSUPPORTED_SHAPE_TYPE` for anything else |
| `circle.contains(arc)` and `circle.contains(otherCircle)` return `false` when the arc or circle touches the circle from inside, or lies on it | return `true`: touching from inside counts as contained, as it already did for points, segments and polygons with straight edges |
| `transform()`, `translate()`, `rotate()` and `scale()` of a clockwise arc that is a full circle can return a counterclockwise one, so a polygon with a round hole gets a wrong `area()` after it moves; a mirrored counterclockwise full circle can stay counterclockwise. `Arc.arcSE()` with equal start and end ignores the direction | keep the direction, or reverse it for a mirror, as for any other arc; `Arc.arcSE()` returns a full circle in the given direction |
| `vector.normalize()` throws `Zero division` for any vector shorter than the tolerance (1e-6), and so do `angleTo()`, `projectionOn()`, `segment.tangentInStart()`, `arc.tangentInStart()`... | throws only for a vector of exactly zero length; a shorter vector is normalized. Check `vector.isZeroLength()` or `segment.isZeroLength()` first if you relied on the error |
| `distanceTo()` between a segment shorter than the tolerance and a circle or an arc, or between circles or arcs with a radius up to the tolerance, throws or returns `undefined`; so do relations of such a segment with a circle, a rect or a polygon | return a result: the tiny segment, circle or arc is measured as a point |
| `shape.distanceTo(value)` returns `undefined` for a value that is not a shape, such as a plain `{x, y}` | throws `Errors.UNSUPPORTED_SHAPE_TYPE`. Wrap a plain `{x, y}` with `new Point(value)` |
| `segment.distanceToPoint(point)` returns the distance | removed; use `segment.distanceTo(point)[0]` |
| `edge.setInclusion(polygon)`, `edge.setOverlap(otherEdge)` | removed; use `SmartIntersections.setEdgeInclusion(edge, polygon)` and `SmartIntersections.setEdgeOverlap(edge, otherEdge)` |

## TypeScript

The declarations are now generated from the sources, so they are stricter than the hand-written 1.x ones where those
were wrong. Nothing in this section changes at runtime.

They need TypeScript 4.7 or newer, and `@flatten-js/core/compat` needs TypeScript 5.0 or newer.

| 1.x | 2.0 |
| --- | --- |
| `import {DE9IM_matrix} from '@flatten-js/core'` and other 1.x type names | See the table of names below |
| `import Flatten from '@flatten-js/core'`, `Flatten.Polygon` as a type | unchanged once the import is `@flatten-js/core/compat` |
| `AnyShape` includes `Box` and `Vector` | It does not: neither is a shape any more. It includes `Rect` |
| `arc.split(point)` is typed `[Arc \| undefined, Arc \| undefined]` | `[Arc \| null, Arc \| null]`, which is what it always returned |
| The cells of `DE9IM` (`I2I`, `B2E`...) are typed as arrays | They may be `undefined`: a cell that was not computed. Use `de9im.I2I?.length` |
| `edge.next`, `edge.prev`, `edge.face` are always set | `undefined` is possible on `Edge`, because a new edge is in no face. Use `PolygonEdge` for the edges of a polygon |

These 1.x type names are exported from `@flatten-js/core/compat` only, as deprecated aliases:

| 1.x name | Name on the main entry |
| --- | --- |
| `DE9IM_matrix`, `DE9IM_element` | `DE9IMMatrix`, `DE9IMElement` |
| `EdgeRelationType` | `Inclusion` |
| `EdgeOverlappingType` | `Overlap` |
| `PlanarSetEntry` | `PlanarSetShape`, or `PlanarSetKeyedEntry` for `{key, value}` |
| `ConstructorEdgeShape` | `Point \| Segment \| Arc` |
| `MultilineShapes` | `MultilineEdgeShape[]` |
| `RelationShape` | `AnyShape` |
| `Interval`, `Comparable`, `Value` | none; `Interval` is exported by `@flatten-js/interval-tree` |

### Edges of polygons and multilines

- `PolygonEdge` is an edge of a polygon face, as `polygon.edges` and `face.edges` return it: `next`, `prev` and
  `face` are always set. The type of the same name on the compat entry is the looser 1.x one, which also takes a
  `new Edge(segment)` that is in no face yet.
- `Multiline` is generic over the shapes of its edges. Built from segments and arcs only, it is typed by them, and
  `edge.start` and `edge.end` are always a `Point`. With a ray or a line they may be `undefined`, because a line has
  no start. A plain `Multiline` is a multiline of any edges.
- If one variable holds both kinds, name the type: `let m: Multiline = new Multiline([segment])`.
- `parseWKT()` returns `Multiline<Segment>`, so a type guard written by hand as `(s): s is Multiline => ...` does not
  compile for its results. Pass `isMultiline` instead: `parsed.filter(isMultiline)`, `parsed.every(isMultiline)`.

```ts
import {Multiline, type Point, type PolygonEdge, type Segment} from '@flatten-js/core';

const path = new Multiline([segment1, segment2]);        // Multiline<Segment>
const start: Point = path.edges[0].start;
const nextStart = (edge: PolygonEdge): Point => edge.next.start;
```

## Hidden from the typings

These members still work at runtime, but are internal helpers and are no longer in the published
TypeScript declarations, so TypeScript code that calls them stops compiling. JavaScript code is
unaffected. Most of them were never in the 1.x typings either.

| Member | Instead |
| --- | --- |
| `polygon.createFromArray()`, `polygon.recreateFaces()` | build a new `Polygon` from faces or points |
| `polygon.removeChain()`, `polygon.removeEndVertex()`, `polygon.rearrange()` | none: low-level face surgery used by the boolean operations |
| `face.setArcLength()`, `face.setOneEdgeArcLength()`, `multiline.setArcLength()` | none: the face or multiline keeps `edge.arc_length` up to date |
| `edge.bv`, `edge.bvStart`, `edge.bvEnd`, `edge.overlap`, `Edge.getOverlap()` | none: boolean-operation bookkeeping |
| `segment.definiteIntegral()`, `arc.definiteIntegral()`, `arc.circularSegmentDefiniteIntegral()`, `arc.circularSegmentArea()`, `arc.breakToFunctional()` | `area()` of the face or polygon |
| `Distance.minmax_tree*()`, `Distance.box2box_minmax()`, `Distance.sort()`, `Distance.distanceToArray()` | `shape.distanceTo(planarSet)` or the `Distance` pair functions |
| `BooleanOperations.removeNotRelevantChains()`, `removeOldFaces()`, `restoreFaces()`, `BOOLEAN_UNION`, `BOOLEAN_INTERSECT`, `BOOLEAN_SUBTRACT` | `unify()`, `subtract()`, `intersect()` |
| `face.merge_with_next_edge()`, `face.shapes2face()`, `Face.points2segments()`, `Face.getSelfIntersections()`, `multiline.getChain()`, `multiline.splitEdgeShape()`, `Line.points2norm()` | none: construction helpers |
| `Utils.DECIMALS` | none (unused) |
| `Errors.CANNOT_INVOKE_ABSTRACT_METHOD` | none: thrown by the methods of `Shape` that every shape overrides |

`edge.arc_length` and `planarSet.index` stay public but are `readonly` in the typings.
