/*
    Calculate relationship between two shapes and return result in the form of
    Dimensionally Extended nine-Intersection Matrix (https://en.wikipedia.org/wiki/DE-9IM)
 */

/**
 * Spatial relations between two shapes, by the [DE-9IM model](https://en.wikipedia.org/wiki/DE-9IM):
 * predicates such as <code>inside</code> and <code>touch</code>, and the full matrix from <code>relate</code>.
 * They take a Line, Segment, Arc, Circle, Rect or Polygon, in any combination and order.
 * @module
 */

import DE9IM from '../data_structures/de9im';
import {
    intersectLine2Box,
    intersectLine2Circle,
    intersectLine2Line,
    intersectLine2Polygon,
    intersectShape2Polygon
} from './intersection';
import {Multiline} from '../shapes/multiline';
import {ray_shoot} from './ray_shooting';
import {setEdgeInclusion} from '../data_structures/smart_intersections';
import * as BooleanOperations from './boolean_op';
import {haveOppositeOrientation} from './orientation';
import {INSIDE, OUTSIDE, BOUNDARY} from '../utils/constants';

import {Polygon} from '../shapes/polygon';
import {EQ_0} from '../utils/utils';
import {isArc, isBox, isCircle, isLine, isPolygon, isRay, isRect, isSegment, kindOf} from '../utils/kind';
import {Errors} from '../utils/errors';
import {reject1xShapes} from '../utils/legacy';
import type {Arc} from '../shapes/arc';
import type {Circle} from '../shapes/circle';
import type {Line} from '../shapes/line';
import type {Point} from '../shapes/point';
import type {Ray} from '../shapes/ray';
import type {Rect} from '../shapes/rect';
import type {Segment} from '../shapes/segment';
import type {AnyShape, ToleranceOptions} from '../types';

/** One-dimensional shape of relateCurve2Curve() */
type Curve = Segment | Arc | Line;
/** Part of a split curve */
type CurvePart = Segment | Arc | Ray | Line;

/**
 * Returns true if shapes are topologically equal:  their interiors intersect and
 * no part of the interior or boundary of one geometry intersects the exterior of the other
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function equal(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): boolean {
    return relate(shape1, shape2, options).equal();
}

/**
 * Returns true if shapes have at least one point in common, same as "not disjoint"
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function intersect(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): boolean {
    return relate(shape1, shape2, options).intersect();
}

/**
 * Returns true if shapes have at least one point in common, but their interiors do not intersect
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 *
 * @example
 * import {Polygon, Relations} from '@flatten-js/core';
 *
 * const left = new Polygon([[0, 0], [5, 0], [5, 5], [0, 5]]);
 * const right = new Polygon([[5, 0], [10, 0], [10, 5], [5, 5]]);
 * Relations.touch(left, right); // => true
 */
export function touch(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): boolean {
    return relate(shape1, shape2, options).touch();
}

/**
 * Returns true if shapes have no points in common neither in interior nor in boundary
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function disjoint(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): boolean {
    return !intersect(shape1, shape2, options);
}

/**
 * Returns true if shape1 lies in the interior of shape2
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 *
 * @example
 * import {Circle, Point, Relations} from '@flatten-js/core';
 *
 * const small = new Circle(new Point(0, 0), 1);
 * const big = new Circle(new Point(0, 0), 5);
 * Relations.inside(small, big); // => true
 * Relations.contain(big, small); // => true
 */
export function inside(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): boolean {
    return relate(shape1, shape2, options).inside();
}

/**
 * Returns true if every point in shape1 lies in the interior or on the boundary of shape2
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function covered(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): boolean {
    return relate(shape1, shape2, options).covered();
}

/**
 * Returns true if the interior of shape1 contains shape2 <br/>
 * Same as inside(shape2, shape1)
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function contain(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): boolean {
    return inside(shape2, shape1, options);
}

/**
 * Returns true if shape1 covers shape2, same as shape2 covered by shape1
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function cover(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): boolean {
    return covered(shape2, shape1, options);
}

/**
 * Returns relation between two shapes as intersection 3x3 matrix, where each
 * element contains relevant intersection as array of shapes.
 * If there is no intersection, element contains empty array
 * If intersection is irrelevant it left undefined. (For example, intersection
 * between two exteriors is usually irrelevant)
 * Supported shapes are Line, Segment, Arc, Circle, Rect and Polygon, in any combination and order.
 * Throws {@link Errors.OPERATION_IS_NOT_SUPPORTED} for other shapes (Point, Ray, Multiline, ...)
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 * @throws {Error} when the relation between given types of shapes is not supported
 *
 * @example
 * import {Circle, Point, Relations, Segment} from '@flatten-js/core';
 *
 * const circle = new Circle(new Point(0, 0), 5);
 * const segment = new Segment(0, 0, 10, 0);
 * const de9im = Relations.relate(segment, circle);
 * de9im.intersect(); // => true
 * de9im.I2I[0].length; // => 5
 */
export function relate(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): DE9IM {
    // Issue #241: the dispatcher used to fall through and return undefined for unsupported
    // pairs, e.g. two segments, so relate(...).intersect() failed with an obscure TypeError.
    // Now pairs that are supported in the opposite order are computed by transposing the matrix,
    // and any pair that is still unknown throws an explicit error.
    if (isBox(shape1) || isBox(shape2)) {
        throw Errors.BOX_IS_NOT_A_SHAPE;
    }

    let denim = relateOrdered(shape1, shape2, options);
    if (denim) return denim;

    denim = relateOrdered(shape2, shape1, options);
    if (denim) return transpose(denim);

    // A Vector is not a shape (P3.16)
    if (kindOf(shape1) === 'vector' || kindOf(shape2) === 'vector') throw Errors.UNSUPPORTED_SHAPE_TYPE;
    reject1xShapes(shape1, shape2);
    throw Errors.OPERATION_IS_NOT_SUPPORTED;
}

/**
 * Dispatch relation calculation by the types of the shapes in the given order.
 * Returns undefined when this order of types is not supported.
 * @param shape1
 * @param shape2
 * @param options - comparison options, see {@link ToleranceOptions}
 * @private
 */
function relateOrdered(shape1: AnyShape, shape2: AnyShape, options?: ToleranceOptions): DE9IM | undefined {
    if (isLine(shape1) && isLine(shape2)) {
        return relateLine2Line(shape1, shape2, options);
    } else if (isLine(shape1) && isCircle(shape2)) {
        return relateLine2Circle(shape1, shape2, options);
    } else if (isLine(shape1) && isRect(shape2)) {
        return relateLine2Box(shape1, shape2, options);
    } else if (isLine(shape1) && isPolygon(shape2)) {
        return relateLine2Polygon(shape1, shape2, options);
    } else if ((isSegment(shape1) || isArc(shape1)) && isPolygon(shape2)) {
        return relateShape2Polygon(shape1, shape2, options);
    } else if ((isSegment(shape1) || isArc(shape1)) && (isCircle(shape2) || isRect(shape2))) {
        return relateShape2Polygon(shape1, new Polygon(shape2), options);
    } else if ((isSegment(shape1) || isArc(shape1)) && (isSegment(shape2) || isArc(shape2) || isLine(shape2))) {
        // Issue #241: one-dimensional shapes, e.g. segment with segment
        return relateCurve2Curve(shape1, shape2, options);
    } else if (isPolygon(shape1) && isPolygon(shape2)) {
        return relatePolygon2Polygon(shape1, shape2, options);
    } else if ((isCircle(shape1) || isRect(shape1)) && (isCircle(shape2) || isRect(shape2))) {
        return relatePolygon2Polygon(new Polygon(shape1), new Polygon(shape2), options);
    } else if ((isCircle(shape1) || isRect(shape1)) && isPolygon(shape2)) {
        return relatePolygon2Polygon(new Polygon(shape1), shape2, options);
    } else if (isPolygon(shape1) && (isCircle(shape2) || isRect(shape2))) {
        return relatePolygon2Polygon(shape1, new Polygon(shape2), options);
    }
    return undefined;
}

/**
 * Return transposed matrix, i.e. the relation between shape2 and shape1
 * built from the relation between shape1 and shape2 (I2B becomes B2I and so on)
 * @param denim
 * @private
 */
function transpose(denim: DE9IM): DE9IM {
    const transposed = new DE9IM();
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            transposed.m[col * 3 + row] = denim.m[row * 3 + col];
        }
    }
    return transposed;
}

/**
 * Return true if segment or arc has zero length and thus is topologically a point
 * @param shape - segment, arc or line
 * @param options - comparison options, see {@link ToleranceOptions}
 * @private
 */
function isDegenerateCurve(shape: Curve, options?: ToleranceOptions): boolean {
    if (isSegment(shape)) return shape.isZeroLength(options);
    if (isArc(shape)) return EQ_0(shape.length, options);
    return false;
}

/**
 * Return boundary points of one-dimensional shape: two end points of segment or arc.
 * Line and closed (full circle) arc have no boundary.
 * Zero-length segment or arc is a point: its interior is the point itself and its boundary is empty
 * @param shape
 * @param options - comparison options, see {@link ToleranceOptions}
 * @private
 */
function curveBoundary(shape: Curve, options?: ToleranceOptions): Point[] {
    if (isLine(shape)) return [];
    if (isDegenerateCurve(shape, options)) return [];
    if (isArc(shape) && shape.start.equalTo(shape.end, options)) return [];
    return [shape.start, shape.end];
}

/**
 * Split one-dimensional shape by the points lying on it, return array of parts
 * @param shape - segment, arc or line
 * @param points
 * @param options - comparison options, see {@link ToleranceOptions}
 * @private
 */
function splitCurve(shape: Curve, points: Point[], options?: ToleranceOptions): CurvePart[] {
    const multiline = new Multiline([shape]);
    multiline.split(points, options);
    return multiline.toShapes();
}

/**
 * Return true if part of a split curve lies on another (bounded) curve.
 * Part is split at all intersection points, so it either overlaps the other curve
 * entirely or touches it at its end points only; it is enough to check its middle point.
 * Unbounded parts (rays or line) of a split line never lie on a bounded curve.
 * @param part - segment, arc, ray or line
 * @param other - segment, arc or line
 * @param options - comparison options, see {@link ToleranceOptions}
 * @private
 */
function partLiesOn(part: CurvePart, other: Curve, options?: ToleranceOptions): boolean {
    if (isRay(part) || isLine(part)) return false;
    return part.middle().on(other, options);
}

/**
 * Return intersection points of two one-dimensional shapes.
 * Zero-length curve is a point, and generic intersection may miss it, e.g. circle to circle
 * intersection used for arcs ignores zero radius. So for a degenerate curve the intersection
 * is derived from point membership (Copilot review on PR #276)
 * @param shape1 - segment, arc or line
 * @param shape2 - segment, arc or line
 * @param options - comparison options, see {@link ToleranceOptions}
 * @private
 */
function curveIntersections(shape1: Curve, shape2: Curve, options?: ToleranceOptions): Point[] {
    // A degenerate curve is a segment or an arc: it has a start point
    if (isDegenerateCurve(shape1, options)) {
        const start = (shape1 as Segment | Arc).start;
        return start.on(shape2, options) ? [start] : [];
    }
    if (isDegenerateCurve(shape2, options)) {
        const start = (shape2 as Segment | Arc).start;
        return start.on(shape1, options) ? [start] : [];
    }
    return shape1.intersect(shape2, options);
}

/**
 * Calculate relation between two one-dimensional shapes (issue #241).
 * Shape1 is segment or arc, shape2 is segment, arc or line. Shape1 may also be a line when
 * the relation between a zero-length shape and a line is calculated with swapped shapes.
 * Interior of the curve is the curve without its end points, boundary is the pair of end points.
 * @param shape1 - segment, arc or line
 * @param shape2 - segment, arc or line
 * @param options - comparison options, see {@link ToleranceOptions}
 * @private
 */
function relateCurve2Curve(shape1: Curve, shape2: Curve, options?: ToleranceOptions): DE9IM {
    // Zero-length shape1 is a point, it cannot be split into parts, and its middle point may lie
    // on the boundary of shape2 rather than in its interior. Calculate the relation with the shapes
    // swapped, where the point is handled as split point of shape2, and transpose the result.
    // Then relate(a, b) and relate(b, a) always agree (Copilot review on PR #276)
    if (isDegenerateCurve(shape1, options) && !isDegenerateCurve(shape2, options)) {
        return transpose(relateCurve2Curve(shape2, shape1, options));
    }

    const denim = new DE9IM();
    const ip = curveIntersections(shape1, shape2, options);

    const boundary1 = curveBoundary(shape1, options);
    const boundary2 = curveBoundary(shape2, options);
    const onBoundary = (pt: Point, boundary: Point[]) => boundary.some(bp => bp.equalTo(pt, options));

    // Split both shapes at intersection points. Intersection points include end points
    // of one shape that lie on the other, so the parts either overlap entirely or not at all
    const parts1 = splitCurve(shape1, ip, options);
    const parts2 = splitCurve(shape2, ip, options);

    // Interior to interior: overlapping parts, and points where interiors cross or touch
    const overlap = parts1.filter(part => partLiesOn(part, shape2, options));
    const crossPoints = ip.filter(
        pt => !onBoundary(pt, boundary1) && !onBoundary(pt, boundary2) && !overlap.some(part => pt.on(part, options))
    );
    denim.I2I = [...overlap, ...crossPoints];
    denim.I2B = boundary2.filter(pt => pt.on(shape1, options) && !onBoundary(pt, boundary1));
    denim.I2E = parts1.filter(part => !partLiesOn(part, shape2, options));

    denim.B2I = boundary1.filter(pt => pt.on(shape2, options) && !onBoundary(pt, boundary2));
    denim.B2B = boundary1.filter(pt => onBoundary(pt, boundary2));
    denim.B2E = boundary1.filter(pt => !pt.on(shape2, options));

    denim.E2I = parts2.filter(part => !partLiesOn(part, shape1, options));
    denim.E2B = boundary2.filter(pt => !pt.on(shape1, options));
    // denim.E2E    not relevant meanwhile

    return denim;
}

/**
 * Matrix cell holding one polygon: <code>[polygon]</code>, or an empty array if the polygon is empty,
 * like the cells of relatePolygon2Polygon(). (1.x stored the bare polygon in E2I of a line and a circle,
 * a rect or a polygon.)
 * @private
 */
function polygonCell(polygon: Polygon): Polygon[] {
    return polygon.isEmpty() ? [] : [polygon];
}

function relateLine2Line(line1: Line, line2: Line, options?: ToleranceOptions): DE9IM {
    const denim = new DE9IM();
    const ip = intersectLine2Line(line1, line2, options);
    if (ip.length === 0) {
        // parallel or equal ?
        if (line1.contains(line2.pt, options) && line2.contains(line1.pt, options)) {
            denim.I2I = [line1]; // equal  'T.F...F..'  - no boundary
            denim.I2E = [];
            denim.E2I = [];
        } else {
            // parallel - disjoint 'FFTFF*T**'
            denim.I2I = [];
            denim.I2E = [line1];
            denim.E2I = [line2];
        }
    } else {
        // intersect   'T********'
        denim.I2I = ip;
        denim.I2E = line1.split(ip, options);
        denim.E2I = line2.split(ip, options);
    }
    return denim;
}

function relateLine2Circle(line: Line, circle: Circle, options?: ToleranceOptions): DE9IM {
    const denim = new DE9IM();
    const ip = intersectLine2Circle(line, circle, options);
    if (ip.length === 0) {
        denim.I2I = [];
        denim.I2B = [];
        denim.I2E = [line];
        denim.E2I = [circle];
    } else if (ip.length === 1) {
        denim.I2I = [];
        denim.I2B = ip;
        denim.I2E = line.split(ip, options);

        denim.E2I = [circle];
    } else {
        // ip.length == 2
        const multiline = new Multiline([line]);
        const ip_sorted = line.sortPoints(ip);
        multiline.split(ip_sorted, options);
        const splitShapes = multiline.toShapes();

        denim.I2I = [splitShapes[1]];
        denim.I2B = ip_sorted;
        denim.I2E = [splitShapes[0], splitShapes[2]];

        denim.E2I = polygonCell(new Polygon([circle.toArc()]).cutWithLine(line, options));
    }

    return denim;
}

function relateLine2Box(line: Line, box: Rect, options?: ToleranceOptions): DE9IM {
    const denim = new DE9IM();
    const ip = intersectLine2Box(line, box, options);
    if (ip.length === 0) {
        denim.I2I = [];
        denim.I2B = [];
        denim.I2E = [line];

        denim.E2I = [box];
    } else if (ip.length === 1) {
        denim.I2I = [];
        denim.I2B = ip;
        denim.I2E = line.split(ip, options);

        denim.E2I = [box];
    } else {
        // ip.length == 2
        const multiline = new Multiline([line]);
        const ip_sorted = line.sortPoints(ip);
        multiline.split(ip_sorted, options);
        const splitShapes = multiline.toShapes();

        /* Are two intersection points on the same segment of the box boundary ? */
        if (box.toSegments().some(segment => segment.contains(ip[0], options) && segment.contains(ip[1], options))) {
            denim.I2I = []; // case of touching
            denim.I2B = [splitShapes[1]];
            denim.I2E = [splitShapes[0], splitShapes[2]];

            denim.E2I = [box];
        } else {
            // case of intersection
            denim.I2I = [splitShapes[1]]; // [segment(ip[0], ip[1])];
            denim.I2B = ip_sorted;
            denim.I2E = [splitShapes[0], splitShapes[2]];

            denim.E2I = polygonCell(new Polygon(box.toSegments()).cutWithLine(line, options));
        }
    }
    return denim;
}

function relateLine2Polygon(line: Line, polygon: Polygon, options?: ToleranceOptions): DE9IM {
    const denim = new DE9IM();
    const ip = intersectLine2Polygon(line, polygon, options);
    const multiline = new Multiline([line]);
    const ip_sorted = ip.length > 0 ? ip.slice() : line.sortPoints(ip);

    multiline.split(ip_sorted, options);

    [...multiline].forEach(edge => setEdgeInclusion(edge, polygon, options));

    denim.I2I = [...multiline].filter(edge => edge.bv === INSIDE).map(edge => edge.shape);
    denim.I2B = [...multiline].slice(1).map(edge => (edge.bv === BOUNDARY ? edge.shape : edge.shape.start!));
    denim.I2E = [...multiline].filter(edge => edge.bv === OUTSIDE).map(edge => edge.shape);

    denim.E2I = polygonCell(polygon.cutWithLine(line, options));

    return denim;
}

function relateShape2Polygon(shape: Segment | Arc, polygon: Polygon, options?: ToleranceOptions): DE9IM {
    const denim = new DE9IM();
    const ip = intersectShape2Polygon(shape, polygon, options);
    const ip_sorted = ip.length > 0 ? ip.slice() : shape.sortPoints(ip, options);

    const multiline = new Multiline([shape]);
    multiline.split(ip_sorted, options);

    [...multiline].forEach(edge => setEdgeInclusion(edge, polygon, options));

    denim.I2I = [...multiline].filter(edge => edge.bv === INSIDE).map(edge => edge.shape);
    denim.I2B = [...multiline].slice(1).map(edge => (edge.bv === BOUNDARY ? edge.shape : edge.shape.start!));
    denim.I2E = [...multiline].filter(edge => edge.bv === OUTSIDE).map(edge => edge.shape);

    denim.B2I = [];
    denim.B2B = [];
    denim.B2E = [];
    for (const pt of [shape.start, shape.end]) {
        switch (ray_shoot(polygon, pt, options)) {
            case INSIDE:
                denim.B2I.push(pt);
                break;
            case BOUNDARY:
                denim.B2B.push(pt);
                break;
            case OUTSIDE:
                denim.B2E.push(pt);
                break;
            default:
                break;
        }
    }

    // denim.E2I  TODO: calculate, not clear what is expected result

    return denim;
}

/**
 * Return the polygon itself if its outer faces are wound like the outer faces of the other polygon,
 * or its reversed copy if they are wound in the opposite direction
 * @param options - comparison options, see {@link ToleranceOptions}
 */
function orientedLike(polygon: Polygon, other: Polygon, options?: ToleranceOptions): Polygon {
    return haveOppositeOrientation(polygon, other, options) ? polygon.clone().reverse() : polygon;
}

function relatePolygon2Polygon(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): DE9IM {
    const denim = new DE9IM();

    // Boolean operations require the same orientation of the operands, but the relation between two polygons
    // does not depend on it (issue #295). Every cell below keeps the direction of the polygon it comes from
    const polygon1_oriented = orientedLike(polygon1, polygon2, options);
    const polygon2_oriented = orientedLike(polygon2, polygon1, options);

    const [ip_sorted1] = BooleanOperations.calculateIntersections(polygon1, polygon2, options);
    const boolean_intersection = BooleanOperations.intersect(polygon1, polygon2_oriented, options);
    const boolean_difference1 = BooleanOperations.subtract(polygon1, polygon2_oriented, options);
    const boolean_difference2 = BooleanOperations.subtract(polygon2, polygon1_oriented, options);
    const inner_clip = BooleanOperations.innerClip(polygon1, polygon2_oriented, options);
    const inner_clip_shapes1 = inner_clip[0];
    const inner_clip_shapes2 =
        polygon2_oriented === polygon2
            ? inner_clip[1]
            : BooleanOperations.innerClip(polygon1_oriented, polygon2, options)[1];
    const outer_clip_shapes1 = BooleanOperations.outerClip(polygon1, polygon2_oriented, options);
    const outer_clip_shapes2 = BooleanOperations.outerClip(polygon2, polygon1_oriented, options);

    denim.I2I = boolean_intersection.isEmpty() ? [] : [boolean_intersection];
    denim.I2B = inner_clip_shapes2;
    denim.I2E = boolean_difference1.isEmpty() ? [] : [boolean_difference1];

    denim.B2I = inner_clip_shapes1;
    denim.B2B = ip_sorted1;
    denim.B2E = outer_clip_shapes1;

    denim.E2I = boolean_difference2.isEmpty() ? [] : [boolean_difference2];
    denim.E2B = outer_clip_shapes2;
    // denim.E2E    not relevant meanwhile

    return denim;
}
