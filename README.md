[![npm version](https://badge.fury.io/js/%40flatten-js%2Fcore.svg)](https://badge.fury.io/js/%40flatten-js%2Fcore)
[![CI](https://github.com/alexbol99/flatten-js/actions/workflows/ci.yml/badge.svg)](https://github.com/alexbol99/flatten-js/actions/workflows/ci.yml)
[![](https://data.jsdelivr.com/v1/package/npm/@flatten-js/core/badge)](https://www.jsdelivr.com/package/npm/@flatten-js/core)

> [!NOTE]
> **flatten-js 2.0 alpha is ready to try:** `npm install @flatten-js/core@next`. It brings TypeScript sources, real tree-shaking and extendable classes. See the [migration guide](https://github.com/alexbol99/flatten-js/blob/next/MIGRATION.md) and [tell us how it went](https://github.com/alexbol99/flatten-js/discussions/341). The stable version is still 1.7.1, and projects on `^1.x` are not affected.

# Javascript library for 2d geometry

**flatten-js** is a javascript library for manipulating abstract geometrical shapes like point, vector, line, ray, segment,
circle, arc and polygon. Shapes may be organized into Planar Set - searchable container which support spatial queries.

**flatten-js** provides a lot of useful methods and algorithms like finding intersections, checking inclusion, calculating distance, applying
affine transformations, performing boolean operations and more.

Packages are distributed in 3 formats: commonjs, umd and es6 modules. Package.json file
provides various entry points suitable for different targets.

TypeScript users may take advantage of static type checking with the type definitions included in the package. They are generated from the TypeScript sources (`dist/types`), for the main entry and for `@flatten-js/core/compat`.

**flatten-js** does not concern too much about visualization.
Anyway, all classes implement svg() method, that returns a string which may be inserted into SVG container. 
It works pretty well together with  [d3js](https://d3js.org/) library, but it is definitely possible to create bridges to other graphic libraries.

The best way to start working with FlattenJS is to use awesome [Observable](https://beta.observablehq.com/) javascript interactive notebooks.
Check out collection of [Tutorials](https://observablehq.com/collection/@alexbol99/flatten-js-tutorials) published in Observable Notebooks.

Full documentation may be found here: [https://alexbol99.github.io/flatten-js/index.html](https://alexbol99.github.io/flatten-js/index.html)

## Contacts

Follow me on Twitter [@alex_bol_](https://twitter.com/alex_bol_)

## Installation

    npm install --save @flatten-js/core

## Usage

```javascript
import {Point, Vector, Circle, Line, Ray, Segment, Arc, Box, Polygon, Matrix, PlanarSet} from '@flatten-js/core';
```

The main entry has named exports only, so a bundler ships only the classes you import.
The default `Flatten` object and the lowercase factories (`point()`, `segment()`...) of 1.x
live in the compat entry, `@flatten-js/core/compat`. Code written for 1.x keeps working
by changing the import line:
```javascript
import Flatten from '@flatten-js/core/compat'
const {Point, Vector, Circle, Line, Ray, Segment, Arc, Box, Polygon, Matrix, PlanarSet} = Flatten;

import {point, vector, circle, line, ray, segment, arc, polygon, matrix} from '@flatten-js/core/compat';
```
Both entries share the same classes, so shapes built through one work with the other.

## Example

After module imported, it is possible to create some construction:
```javascript
    import {Point, Circle, Segment} from '@flatten-js/core';

    // make some construction
    let s1 = new Segment(10,10,200,200);
    let s2 = new Segment(10,160,200,30);
    let c = new Circle(new Point(200, 110), 50);
    let ip = s1.intersect(s2);
```

You may test the code above also in [NPM RunKit](https://npm.runkit.com/@flatten-js/core)

You may also check out examples section in the code which illustrate different use cases:
* in nodejs
* in a browser using ```<script>``` tag with **unpkg.com** loader
* in a React application 

## Content of the library

### Basic shapes
**flatten-js** library implements following basic shapes:
* [Point](https://alexbol99.github.io/flatten-js/Point.html)
* [Vector](https://alexbol99.github.io/flatten-js/Vector.html)
* [Line](https://alexbol99.github.io/flatten-js/Line.html)
* [Ray](https://alexbol99.github.io/flatten-js/Ray.html)
* [Segment](https://alexbol99.github.io/flatten-js/Segment.html)
* [Arc (circular)](https://alexbol99.github.io/flatten-js/Arc.html)
* [Circle](https://alexbol99.github.io/flatten-js/Circle.html)
* Rect (axis-aligned rectangle shape, new in 2.0)
* [Box](https://alexbol99.github.io/flatten-js/Box.html) (bounding box only in 2.0; use Rect as a shape)

### Polygon

[Polygon](https://alexbol99.github.io/flatten-js/Polygon.html) in **flatten-js** library is actually a multi-polygon.
Polygon is a collection of faces - 
closed oriented chains of edges, which may be of type Segment or Arc. The most external face
called island, a face included into it is called hole. Holes in turn may have inner islands,
number of inclusion levels is unlimited.
 
Orientation of islands and holes is matter for calculation
of relationships and boolean operations, holes should have orientation opposite to islands.
It means that for proper results faces in a polygon should be **orientable**: they should not have self-intersections.
A face may touch itself at a point.
Faces also should not overlap each other. Method ```isValid()``` checks if polygon fit these rules.

Constructor of the polygon object accept various inputs:
* Array of shapes (instances of Flatten.Segment or Flatten.Arc) that represent closed chains
* Array of shapes as json objects that represent closed chains 
* Array of points (Flatten.Point) that represent vertices of the polygon
* Array of numeric pairs [x,y] that represent vertices of the polygon
* Instances of Circle, Rect or Box

Polygon provides various useful methods:
* ```area``` - calculate area of a polygon
* ```addFace``` - add a new face to polygon
* ```deleteFace``` - removes face from polygon
* ```addVertex``` - split an edge of polygon adn create new vertex
* ```cut``` - cut polygon with multiline into sub-polygons
* ```findEdgeByPoint``` - find edge in polygon
* ```contains``` - test if polygon contains shape (point, segment or arc)
* ```transform``` - transform polygon using affine transformation matrix
* ```reverse``` - revert orientation of faces
* ````splitToIslands```` - split to array of islands with holes

`splitToIslands()` uses the largest face's orientation to identify outer faces.
Opposite-oriented faces represent holes (voids), and are attached to islands that contain them.
A hole moved completely outside the islands contributes no filled region and is omitted from
the returned polygons; it is not reversed into a new island. The original polygon is unchanged,
so the result may contain fewer faces than the input. This method does not clip partially
overlapping faces; callers should supply non-overlapping faces with consistent winding.

### Multiline

[Multiline](https://alexbol99.github.io/flatten-js/Multiline.html) represents an unclosed chain of edges of type Segment or Arc.
The first edge may also be a Ray that comes from infinity, the last edge may be a Ray that goes to infinity,
and a multiline may consist of a single Line.

Multiline provides various useful methods:
* ```clip(polygon)``` - return the parts of the multiline that lie inside the polygon, as an array of multilines
* ```split(point)``` - split the multiline at a point into ```[before, after]``` multilines, without changing the original
* ```split(points)``` - add vertices at the given points (changes the multiline)
* ```intersect``` - find intersection points with another shape
* ```distanceTo``` - calculate distance and shortest segment to another shape
* ```transform``` - transform the multiline using affine transformation matrix

```javascript
let {point, segment, multiline, polygon} = Flatten;
let ml = multiline([segment(point(0,0), point(10,0)), segment(point(10,0), point(10,10))]);
let parts = ml.clip(polygon([[2,-5],[8,-5],[8,5],[2,5]]));  // one multiline from (2,0) to (8,0)
let [before, after] = ml.split(point(5,0));
```

### Planar Set

Planar Set is a container of shapes that enables spatial seach by rectangular query.

### Transformations

All the shape classes have methods ```translate```, ```rotate``` and ```scale``` 
which may be chained. ```Vector``` is not a shape: it has ```rotate``` (around the origin) and ```scale```,
but no ```translate```, and ```vector.transform(matrix)``` ignores the translation part of the matrix.
<br/>Example:
```javascript
// Rotate segment by 45 deg around its center
let {point,segment,matrix} = Flatten;
let s = segment(point(20,30), point(60,70));
let center = s.box.center;
let angle = 45.*Math.PI/180.;
let rotated_segment = s.rotate(angle, center)
```
Method ```transform(matrix)``` applies any affine transformation matrix.
A matrix is created from six numbers ```new Matrix(a, b, c, d, tx, ty)```, from a 3x3 array of rows,
or from an object ```{a, b, c, d, e, f}``` such as a ```DOMMatrix```.
Lines and rays transform both their anchor point and direction; a matrix that collapses
the direction of a line or ray to a point throws ```Errors.ILLEGAL_PARAMETERS```.
### Intersection points

All classes have method ```intersect(otherShape)``` that return array of intersection points,
if two shapes intersect each other, or empty array otherwise. The is no predefined order
of intersection points in the array. Each point appears once, also where shapes intersect
at a common vertex of two edges of a polygon, box or multiline.

Please don't be confused, there are another two methods ```BooleanOperations.intersect()```
that performs boolean intersection of polygons and logical predicate ```Relations.intersect()```
that check if two shapes intersected or not. 

### Distance between shapes

All basic classes and polygon have method ```distanceTo(othershape)``` 
that calculate distance to other shape. Together with the distance function returns the shortest segment
between two shapes - segment between two closest point, where the first point lays
on ```this``` shape, and the second - on the other shape, see example:
```javascript
let s = segment(point(10,30), point(150, 40));
let c = circle(point(75,75),10);
let [dist,shortest_segment] = s.distanceTo(c);
```

### Intersection model (DE-9IM) 

The Dimensionally Extended nine-Intersection Model
 ([DE-9IM](https://en.wikipedia.org/wiki/DE-9IM)) is a topological model and a standard
 used to describe the spatial relations of two geometries in 2-dimensional plane.
 
 First, for every shape we define:
 * An interior
 * A boundary
 * An exterior
 
 For polygons, the interior, boundary and exterior are obvious, other types have some exclusions:
 * Point has no interior
 * Line has no boundary
 
 The DE-9IM model based on a 3×3 intersection matrix with the form:
 ```
          [ I(a) ^ I(b)   B(a) ^ I(b)   E(a) ^ I(b)
 de9im =    I(a) ^ B(b)   B(a) ^ B(b)   E(a) ^ B(b)
            I(a) ^ E(b)   B(a) ^ E(b)   E(a) ^ E(b)  ]
```

where ```a```and  ```b``` are two shapes (geometries), 

```I(), B(), E()``` denotes interior, boundary and exterior operator and

```^``` denotes operation of intersection. 
Dimension of intersection result depends on the dimension of shapes, for example,
* intersection between an interior of the line and an interior of the polygon is an
 array of segments
* intersection between an interior of the line and boundary polygon is 
an array of points (may include segments in case of touching)
* intersection between interiors of two polygons (if exists) will be
a polygon. 

DE-9IM matrix describes any possible relationships between two shapes on the plane.

DE-9IM matrix is available via method ```relate``` under namespace ```Relations```.

Relations are supported between shapes of types `Line`, `Segment`, `Arc`, `Circle`, `Rect` and `Polygon`,
in any combination and order. Other shapes (for example `Point`, `Ray` or `Multiline`) are not supported yet:
```relate``` and the predicates below throw `Operation is not supported` error for them.

Each element of DE-9IM matrix is an array of the objects representing corresponding intersection.
Empty array represents case of no intersection.
If intersection is not applicable (i.e. intersection with a boundary for a line which has no boundary),
correspondent cell left undefined.

Intersection between two exteriors not calculated because usually it is meaningless.

```javascript
let {relate} = Flatten.Relations;
// 
// define two shapes: polygon1, polygon2
//
let de9im = relate(polygon1, polygon2);
//
// explore 8 of 9 fields of the de9im matrix:
// de9im.I2I  de9im.B2I  de9im.E2I
// de9im.I2B  de9im.B2B  de9im.E2B
// de9im.I2E  de9im.B2E     N/A
```

Another common way to represent DE-9IM matrix is a string where 
* ```T``` represent intersection where array is not impty
* ```F``` represent intersection where array is empty
* ```.``` means not relevant or not applicable

String may be obtained with ```de9im.toString()``` method.

### Relationship predicates

The spatial relationships between two shapes exposed via namespace `Relations`.
The spatial predicates return `true` if relationship match and `false` otherwise.
```javascript
let {intersect, disjoint, equal, touch, inside, contain, covered, cover} = Flatten.Relations;
// define shape a and shape b
let p = intersect(a, b);
console.log(p)             // true / false
```
* ```intersect``` - shapes a and b have at least one common point
* ```disjoint``` -  opposite to ```intersect```
* `equal` - shapes a and b are topologically equal
* `touch` - shapes a and b have at least one point in common but their interiors not intersect
* `inside` - shape a lies in the interior of shape b
* `contain` - shape b lies in the interior of shape a
* `covered` - every point of a lies or in the interior or on the boundary of shape b
* `cover` - every point of b lies or in the interior or on the boundary of shape a

### Boolean operations

Boolean operations on polygons available via namespace **BooleanOperations**.
Polygons in boolean operation should be valid: both operands should have same meaning of face orientation,
faces should not overlap each other and should not have self-intersections.

If the outer faces of the operands have opposite orientation, one clockwise and the other counterclockwise,
the operation throws `Errors.OPPOSITE_POLYGON_ORIENTATION`. Operations never change orientation of the operands:
make it the same **before** calling a boolean operation, for example with `polygon.reverse()`.

All islands of one polygon should have the same orientation too. If some of its outer faces are clockwise and some
counterclockwise, boolean operations and relations throw `Errors.DIFFERENT_FACE_ORIENTATION`.
Use `face.reverse()` on an island and on its holes to change them.

User is responsible to provide valid polygons, boolean operation methods do not check other rules of validity.

```javascript
let {unify, subtract, intersect, innerClip, outerClip} = BooleanOperations;
```
* `unify` - unify two polygons and return resulted polygon
* `subtract` - subtract second polygon from the first and return resulted polygon
* `intersect` - intersect two polygons and return resulted polygon
* `innerClip` - intersect two polygons and return boundary of intersection as 2 arrays.
 The first aray contains edges of the first polygon, the second - the edges of the second
* `outerClip` - clip boundary of the first polygon with the interior of the second polygon

Implementation based on Weiler-Atherton clipping algorithm,
described in the article [Hidden Surface Removal Using Polygon Area Sorting](https://www.cs.drexel.edu/~david/Classes/CS430/HWs/p214-weiler.pdf)

### Serialization

All **flatten-js** shape objects may be serialized using `JSON.stringify()` method.
`JSON.stringify` transforms object to string using `.toJSON()` formatter implemented in the class. 
`JSON.parse` restore object from a string, and then constructor can use this object to create Flatten object.
 
```javascript
let {lint, point} = Flatten;
let l = line(point(4, 0), point(0, 4));
// Serialize
let str = JSON.stringify(l);  
// Parse and reconstruct
let l_json = JSON.parse(str);
let l_parsed = line(l_json);
```

### Visualization

All classes provide `svg()` method, that create svg string that may be inserted into svg container element
in a very straightforward way:

```html
<body>
    <svg id="stage" width="500" height="500"></svg>
<script>
    const Flatten = window["@flatten-js/core"];
    const {point, circle, segment} = Flatten;

    // make some construction
    let s1 = segment(10,10,200,200);
    let s2 = segment(10,160,200,30);
    let c = circle(point(200, 110), 50);
    let ip = s1.intersect(s2);

    document.getElementById("stage").innerHTML = s1.svg() + s2.svg() + c.svg() + ip[0].svg();
</script>
</body>
```

Method `svg()` may accept as a parameter an object that enables to define
several basic attributes of svg element:
 `stroke`, `strokeWidth`, `fill`, `fillRule`, `fillOpacity`, `id` and `className`.
 If attributes not provided, method `svg()` use default values.

Rays and lines are infinite, so a multiline that contains them needs a box to be drawn in:
`multiline.svg(box, attrs)` and `multiline.dpath(box)` clip the infinite parts to the box.
Without a box, infinite parts are skipped.
 

### Other packages

Other packages, published under scope **@flatten-js/**:

| Name                                                                                    |                                  Description                                  |
|-----------------------------------------------------------------------------------------|:-----------------------------------------------------------------------------:|
| [@flatten-js/interval-tree](https://www.npmjs.com/package/@flatten-js/interval-tree)    |                          Interval binary search tree                          |
| [@flatten-js/boolean-op](https://www.npmjs.com/package/@flatten-js/boolean-op)          | Boolean operations (deprecated, use this functionality from the core package) |
|  [@flatten-js/polygon-offset](https://www.npmjs.com/package/@flatten-js/polygon-offset) |                                Polygon offset                                 |

## Support

<a href="https://www.buymeacoffee.com/alexbol99" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/default-orange.png" alt="Buy Me A Coffee" height="41" width="174"></a>
