# flatten-js

[![npm version](https://img.shields.io/npm/v/@flatten-js/core/next?label=npm%40next)](https://www.npmjs.com/package/@flatten-js/core?activeTab=versions)
[![CI](https://github.com/alexbol99/flatten-js/actions/workflows/ci.yml/badge.svg?branch=next)](https://github.com/alexbol99/flatten-js/actions/workflows/ci.yml?query=branch%3Anext)
[![License: MIT](https://img.shields.io/npm/l/@flatten-js/core)](https://github.com/alexbol99/flatten-js/blob/next/LICENSE)

A TypeScript library for 2D geometry. It has points, vectors, lines, rays, segments, arcs, circles, rectangles, polygons
and multilines, and it can

- find intersections and distances between shapes;
- unite, subtract and intersect polygons, with arcs as true edges, not approximated by segments;
- test how two shapes relate: inside, touching, covered and so on;
- move, rotate, scale and transform shapes;
- search many shapes by area, with a spatial index;
- write shapes as SVG and JSON, and read WKT.

It works in Node.js 20 or newer and in browsers. It computes geometry and leaves drawing to you.

![Two polygons with arcs, and the results of unify, subtract and intersect](https://raw.githubusercontent.com/alexbol99/flatten-js/next/.github/images/boolean-operations.svg)

> [!NOTE]
> This page describes **flatten-js 2.0**, which is in beta: install it with the `next` tag.
> Its API is frozen, so only bug fixes and documentation will change before the final release.
> `npm install @flatten-js/core` without a tag still gives you 1.x, described in
> [its own README](https://github.com/alexbol99/flatten-js/blob/master/README.md).
> Coming from 1.x? Read the [migration guide](https://github.com/alexbol99/flatten-js/blob/next/MIGRATION.md), and please
> [tell us how it went](https://github.com/alexbol99/flatten-js/discussions/341).

## Install

```sh
npm install @flatten-js/core@next
```

The type declarations are included.

## Quick start

```js
import {Circle, Point, Segment} from '@flatten-js/core';

const segment = new Segment(new Point(0, 0), new Point(10, 0));
const circle = new Circle(new Point(5, 0), 2);

const points = segment.intersect(circle);
console.log(points.map(p => p.x)); // [3, 7]

const [distance, shortest] = circle.distanceTo(new Point(5, 6));
console.log(distance); // 4
console.log(shortest.start.y, shortest.end.y); // 2 6

console.log(circle.contains(new Point(5, 1))); // true
```

The package has named exports only, so a bundler ships only what you import: `Point` alone is about 7 kB compressed, the
whole library about 26 kB. CommonJS works too: `const {Point} = require('@flatten-js/core')`.

### Code written for 1.x

The default `Flatten` object and the lowercase factories (`point()`, `segment()`...) are in a second entry,
`@flatten-js/core/compat`. Both entries share the same classes, so you can mix them:

```js
import Flatten, {point, segment} from '@flatten-js/core/compat';
import {Segment} from '@flatten-js/core';

const s = segment(point(0, 0), point(4, 3));
console.log(s.length); // 5
console.log(s instanceof Segment, s instanceof Flatten.Segment); // true true
```

Changing the import is not always enough, because some behavior changed too. The
[migration guide](https://github.com/alexbol99/flatten-js/blob/next/MIGRATION.md) lists every change and has a codemod
that rewrites the imports and factories for you.

### In a page without a bundler

The script defines one global object, which has everything of the compat entry:

```html
<svg id="stage" width="300" height="220"></svg>
<script src="https://unpkg.com/@flatten-js/core@next/dist/main.umd.js"></script>
<script>
  const {point, circle, segment} = window['@flatten-js/core'];

  const s = segment(point(10, 10), point(280, 200));
  const c = circle(point(150, 110), 60);
  const shapes = [s, c, ...s.intersect(c)];
  document.getElementById('stage').innerHTML = shapes.map(shape => shape.svg()).join('');
</script>
```

## Documentation

- [API reference](https://alexbol99.github.io/flatten-js/v2/) of 2.0, also as
  [llms.txt](https://alexbol99.github.io/flatten-js/v2/llms.txt) for AI agents
- [Storybook](https://alexbol99.github.io/flatten-js/storybook/): shapes and operations you can move and change
- [Migration guide](https://github.com/alexbol99/flatten-js/blob/next/MIGRATION.md) from 1.x to 2.0
- [Examples](https://github.com/alexbol99/flatten-js/blob/next/examples/README.md) for Node.js, a plain browser page, and React with Vite
- [Release notes](https://github.com/alexbol99/flatten-js/releases)
- [API reference of 1.x](https://alexbol99.github.io/flatten-js/index.html) and
  [Observable tutorials](https://observablehq.com/collection/@alexbol99/flatten-js-tutorials), also written for 1.x. Most
  of both applies to 2.0; the migration guide tells you what does not.

## What is in the library

| Export | What it is |
| --- | --- |
| `Point`, `Segment`, `Line`, `Ray`, `Arc`, `Circle`, `Rect` | Shapes. An `Arc` is a part of a circle; a `Rect` is parallel to the axes |
| `Polygon` | One or more closed contours of segments and arcs, with holes and islands at any depth |
| `Multiline` | An open chain of segments and arcs. It may start and end with a ray |
| `Vector`, `Matrix` | A direction with a length, and an affine transformation |
| `Box` | The bounding box of a shape, `shape.box`. It is not a shape itself: use `new Rect(box)` |
| `PlanarSet` | A set of shapes with a spatial index |
| `BooleanOperations` | `unify`, `subtract`, `intersect`, `innerClip`, `outerClip` |
| `Relations` | `relate`, and the predicates `intersect`, `disjoint`, `equal`, `touch`, `inside`, `contain`, `covered`, `cover` |
| `isPoint`, `isSegment`, `isPolygon`... | Type checks that also work if your app loads two copies of 2.x |
| `parseWKT`, `Errors`, `isFlattenError`, `Utils` | Reading WKT, errors, and the tolerance |

### Intersections and distances

`a.intersect(b)` returns an array of points, empty if the shapes do not meet. Their order is not defined.
`a.distanceTo(b)` returns the distance and the shortest segment, which goes from `a` to `b`.

### Polygons

Build a polygon from vertices, from segments and arcs, or from a circle or a rectangle. Each `addFace()` adds a contour.
A hole must be wound in the opposite direction to the contour around it:

```js
import {Circle, Point, Polygon, CW} from '@flatten-js/core';

const plate = new Polygon([[0, 0], [100, 0], [100, 50], [0, 50]]);
plate.addFace([[10, 10], [10, 40], [40, 40], [40, 10]]); // a square hole
plate.addFace([new Circle(new Point(70, 25), 10).toArc(CW)]); // a round hole

console.log(plate.faces.size); // 3
console.log(plate.area().toFixed(2)); // 3785.84
console.log(plate.contains(new Point(70, 25))); // false
console.log(plate.isValid()); // true
```

In a valid polygon no contour crosses itself and contours do not overlap. Boolean operations and relations expect valid
polygons and do not check this for you; `isValid()` finds contours that cross themselves.

### Boolean operations

```js
import {BooleanOperations, Circle, Point, Polygon, Rect} from '@flatten-js/core';

const square = new Polygon(new Rect(0, 0, 10, 10));
const disk = new Polygon(new Circle(new Point(10, 5), 3));

const {unify, subtract, intersect} = BooleanOperations;
console.log(unify(square, disk).area().toFixed(2)); // 114.14
console.log(subtract(square, disk).area().toFixed(2)); // 85.86
console.log(intersect(square, disk).area().toFixed(2)); // 14.14
```

The operands are not changed. Their outer contours must be wound in the same direction, otherwise the call throws
`Errors.OPPOSITE_POLYGON_ORIENTATION`. Compare `polygon.orientation()` and call `polygon.reverse()` on one of them first.

### Relations

```js
import {Circle, Point, Rect, Relations} from '@flatten-js/core';

const rect = new Rect(0, 0, 10, 10);
const circle = new Circle(new Point(5, 5), 2);

console.log(Relations.inside(circle, rect)); // true
console.log(Relations.touch(circle, rect)); // false
```

Relations work between lines, segments, arcs, circles, rectangles and polygons, in any combination. `Relations.relate(a, b)`
returns the whole [DE-9IM](https://en.wikipedia.org/wiki/DE-9IM) matrix: each cell, such as `I2B` (the interior of `a`
with the boundary of `b`), is an array of the shapes they have in common.

### Transformations

`translate`, `rotate`, `scale` and `transform(matrix)` return a new shape and can be chained. Angles are in radians.

```js
import {Matrix, Point, Segment} from '@flatten-js/core';

const segment = new Segment(new Point(20, 30), new Point(60, 30));
const turned = segment.rotate(Math.PI / 2, segment.middle()).translate(0, 5);
console.log(turned.start.x, turned.start.y.toFixed(2)); // 40 15.00

const matrix = new Matrix().translate(100, 0).scale(2, 2);
console.log(segment.transform(matrix).length); // 80
```

Circles and arcs cannot be scaled unevenly, because the result would be an ellipse; this throws an error.

### Spatial search

```js
import {Box, Circle, PlanarSet, Point} from '@flatten-js/core';

const set = new PlanarSet();
for (let i = 0; i < 100; i++) set.add(new Circle(new Point(i * 10, 0), 2));

console.log(set.search(new Box(15, -5, 45, 5)).length); // 3
console.log(set.hit(new Point(30, 1)).length); // 1
```

`search()` compares bounding boxes, so it can also return a shape that is only near the box.

### Tolerance

Numbers that differ by less than `0.000001` are treated as equal. Pass `{tolerance}` as the last argument to change that for one call:

```js
import {Point, Segment} from '@flatten-js/core';

const segment = new Segment(new Point(0, 0), new Point(10, 0));
console.log(segment.contains(new Point(5, 0.001))); // false
console.log(segment.contains(new Point(5, 0.001), {tolerance: 0.01})); // true
```

### Errors

Every error the library throws has a `code`. `isFlattenError()` tells these errors from others:

```js
import {BooleanOperations, Polygon, isFlattenError} from '@flatten-js/core';

const a = new Polygon([[0, 0], [4, 0], [4, 4], [0, 4]]);
const b = new Polygon([[2, 2], [2, 6], [6, 6], [6, 2]]); // wound the other way
try {
  BooleanOperations.unify(a, b);
} catch (error) {
  if (isFlattenError(error)) console.log(error.code); // OPPOSITE_POLYGON_ORIENTATION
}
```

### SVG, JSON and WKT

```js
import {Point, Segment, isPolygon, parseWKT} from '@flatten-js/core';

const segment = new Segment(new Point(0, 0), new Point(4, 3));
const svg = segment.svg({stroke: 'red', strokeWidth: 2}); // <line ... />, to put inside an <svg> element

const copy = new Segment(JSON.parse(JSON.stringify(segment)));
console.log(copy.equalTo(segment)); // true

const polygon = parseWKT('POLYGON ((0 0, 4 0, 4 4, 0 4, 0 0))');
console.log(isPolygon(polygon), polygon.area()); // true 16
```

### Your own classes

The classes can be extended, and methods such as `translate()` return your subclass. If its constructor takes other
arguments than the library class, override `create()`: see
[Your own subclasses](https://github.com/alexbol99/flatten-js/blob/next/MIGRATION.md#your-own-subclasses).

## Related packages

| Package | |
| --- | --- |
| [@flatten-js/interval-tree](https://www.npmjs.com/package/@flatten-js/interval-tree) | The interval search tree behind `PlanarSet` |
| [@flatten-js/spatial-graph](https://www.npmjs.com/package/@flatten-js/spatial-graph) | Networks of points and segments: shortest paths, nearest edge, splitting and merging. For 2.0, install its `next` tag too |
| [@flatten-js/polygon-offset](https://www.npmjs.com/package/@flatten-js/polygon-offset) | Polygon offset. It works with 1.x only for now |

You don't need `@flatten-js/boolean-op` any more: boolean operations are part of this package.

## Help and contributing

Ask questions in [Discussions](https://github.com/alexbol99/flatten-js/discussions) and report bugs in
[Issues](https://github.com/alexbol99/flatten-js/issues). Work on 2.0 happens in the `next` branch.
[CONTRIBUTING.md](https://github.com/alexbol99/flatten-js/blob/next/CONTRIBUTING.md) explains how to set up the project and send a pull request.

If the library is useful to you, you can [buy me a coffee](https://www.buymeacoffee.com/alexbol99).

## License

[MIT](https://github.com/alexbol99/flatten-js/blob/next/LICENSE) © Alex Bol
