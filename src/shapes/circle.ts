/**
 * Created by Alex Bol on 3/6/2017.
 */

import {convertToString} from '../utils/attributes';
import {Shape} from './shape';
import {Point} from './point';
import {Box} from '../math/box';
import {Arc} from './arc';
import {Matrix} from '../math/matrix';
import {Errors} from '../utils/errors';
import {KIND, kindOf, isArc, isCircle, isLine, isPoint, isSegment} from '../utils/kind';
import {reject1xShapes, rejectNonShape} from '../utils/legacy';
import {EQ_0, LE} from '../utils/utils';
import {shape2planarSet} from '../algorithms/distance_linear';
import {point2circle, segment2circle, circle2circle, circle2line, arc2circle} from '../algorithms/distance_curves';
import {
    intersectLine2Circle,
    intersectRay2Circle,
    intersectSegment2Circle,
    intersectCircle2Circle,
    intersectCircle2Box,
    intersectArc2Circle
} from '../algorithms/intersection_curves';
import type {SVGAttributes} from '../utils/attributes';
import type {Line} from './line';
import type {Ray} from './ray';
import type {Segment} from './segment';
import type {Rect} from './rect';
import type {Polygon} from './polygon';
import type {Multiline} from './multiline';
import type {PlanarSet} from '../data_structures/planar_set';
import type {AnyShape, DistanceResult, DistanceFromHook, IntersectHook, ToleranceOptions} from '../types';

/**
 * Class representing a circle
 *
 * @example
 * import {Circle, Point, Segment} from '@flatten-js/core';
 *
 * const circle = new Circle(new Point(0, 0), 5);
 * circle.contains(new Point(3, 4)); // => true
 * circle.intersect(new Segment(-10, 0, 10, 0)).length; // => 2
 * circle.distanceTo(new Point(8, 0))[0]; // => 3
 */
export class Circle extends Shape {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'circle' {
        return 'circle';
    }

    /** Circle center */
    declare pc: Point;
    /** Circle radius */
    declare r: number;

    /**
     * Circle may be constructed by center point and radius, or by a circle-like object <code>{pc, r}</code>
     * @param pc - circle center point
     * @param r - circle radius
     */
    constructor(pc?: Point, r?: number);
    constructor(circle: Circle);
    // Constructor arguments are parsed at runtime, as in 1.x; the overloads above are the typed forms
    constructor(...args: unknown[]) {
        super();
        this.pc = new Point();
        this.r = 1;

        if (args.length === 1 && args[0] instanceof Object && (args[0] as Circle).name === 'circle') {
            const {pc, r} = args[0] as Circle;
            this.pc = new Point(pc);
            this.r = r;
        } else {
            const [pc, r] = [...args] as [Point | undefined, number | undefined];
            // Brand read inline, as in the Segment and Line constructors (ADR 0001, section 4)
            if (pc && pc[KIND] === 'point') this.pc = pc.clone();
            else reject1xShapes(pc);
            if (r !== undefined) this.r = r;
        }
        // throw Errors.ILLEGAL_PARAMETERS;    unreachable code
    }

    /**
     * Builds a new Circle of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(pc, r)</code>.
     */
    create(pc: Point, r: number): this {
        return new (this.constructor as CircleConstructor<this>)(pc, r);
    }

    /**
     * Return new cloned instance of circle
     */
    clone(): this {
        return this.create(this.pc.clone(), this.r);
    }

    /**
     * Circle center: a copy, as Arc.center (in 1.x it was the circle's own point)
     */
    get center(): Point {
        return this.pc.clone();
    }

    /**
     * Circle bounding box
     */
    get box(): Box {
        return new Box(this.pc.x - this.r, this.pc.y - this.r, this.pc.x + this.r, this.pc.y + this.r);
    }

    /**
     * Return true if circle contains shape: no point of shape lies outside of the circle. <br/>
     * Supported shapes are Point, Segment, Arc, Circle, Rect, Polygon and Multiline.
     * A shape that touches the circle from inside is contained.
     * A circle is convex, so it contains a Rect when it contains its four corners, and a Polygon or a
     * Multiline when it contains every edge (holes do not matter). A Line or a Ray is unbounded and
     * never contained.
     * @param shape - test shape
     * @param options - comparison options, see {@link ToleranceOptions}
     * @throws {Error} BOX_IS_NOT_A_SHAPE for a Box, UNSUPPORTED_SHAPE_TYPE for a Vector or another value
     */
    contains(shape: AnyShape, options?: ToleranceOptions): boolean {
        if (isPoint(shape)) {
            return LE(shape.distanceTo(this.pc, options)[0], this.r, options);
        }

        if (isSegment(shape)) {
            return (
                LE(shape.start.distanceTo(this.pc, options)[0], this.r, options) &&
                LE(shape.end.distanceTo(this.pc, options)[0], this.r, options)
            );
        }

        if (isArc(shape)) {
            // Farthest point of the arc from this center: the point of its circle that faces away
            // from this center, if it lies on the arc, else one of the arc ends (P3.16: an arc that
            // touches the circle from inside is contained)
            const dx = shape.pc.x - this.pc.x;
            const dy = shape.pc.y - this.pc.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d === 0) {
                return LE(shape.r, this.r, options);
            }
            const far = new Point(shape.pc.x + (shape.r * dx) / d, shape.pc.y + (shape.r * dy) / d);
            if (shape.contains(far, options)) {
                return LE(d + shape.r, this.r, options);
            }
            return (
                LE(shape.start.distanceTo(this.pc, options)[0], this.r, options) &&
                LE(shape.end.distanceTo(this.pc, options)[0], this.r, options)
            );
        }

        if (isCircle(shape)) {
            // Contained when its farthest point is inside or on this circle (touching from inside counts)
            return LE(shape.pc.distanceTo(this.pc, options)[0] + shape.r, this.r, options);
        }

        switch (kindOf(shape)) {
            case 'rect': {
                const {x, y, width, height} = shape as Rect;
                return (
                    containsXY(this, x, y, options) &&
                    containsXY(this, x + width, y, options) &&
                    containsXY(this, x + width, y + height, options) &&
                    containsXY(this, x, y + height, options)
                );
            }
            case 'polygon':
            case 'multiline': {
                // Edges of a polygon are segments and arcs; a multiline may also hold a line or a ray
                for (const edge of (shape as Polygon | Multiline).edges) {
                    if (!this.contains(edge.shape, options)) return false;
                }
                return true;
            }
            case 'line':
            case 'ray':
                return false;
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
        }
        reject1xShapes(shape);
        throw Errors.UNSUPPORTED_SHAPE_TYPE;
    }

    /**
     * Transform circle to closed arc
     * @param counterclockwise
     */
    toArc(counterclockwise = true): Arc {
        return adoptOne(this, new Arc(this.pc, this.r, Math.PI, -Math.PI, counterclockwise));
    }

    /**
     * Method scale is supported only for uniform scaling of the circle with (0,0) center
     * @param sx
     * @param sy
     */
    scale(sx: number, sy: number): this {
        if (sx !== sy) throw Errors.OPERATION_IS_NOT_SUPPORTED;
        if (!(this.pc.x === 0.0 && this.pc.y === 0.0)) throw Errors.OPERATION_IS_NOT_SUPPORTED;
        return this.create(this.pc, this.r * sx);
    }

    /**
     * Return new circle transformed using affine transformation matrix
     * @param matrix - affine transformation matrix
     * @throws {Error} OPERATION_IS_NOT_SUPPORTED if the matrix turns circles into ellipses (uneven scale or skew)
     */
    transform(matrix: Matrix = new Matrix()): this {
        return this.create(this.pc.transform(matrix), this.r * uniformScale(matrix));
    }

    /**
     * Returns array of intersection points between circle and other shape
     * @param shape Shape of the one of supported types
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[] {
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point':
                return adoptEach(this, this.contains(shape, options) ? [shape as Point] : []);
            case 'line':
                return adoptEach(this, intersectLine2Circle(shape as Line, this, options));
            case 'ray':
                return adoptEach(this, intersectRay2Circle(shape as Ray, this, options));
            case 'segment':
                return adoptEach(this, intersectSegment2Circle(shape as Segment, this, options));
            case 'circle':
                return adoptEach(this, intersectCircle2Circle(shape as Circle, this, options));
            case 'rect':
                return adoptEach(this, intersectCircle2Box(this, shape as Rect, options));
            case 'arc':
                return adoptEach(this, intersectArc2Circle(shape as Arc, this, options));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'polygon':
            case 'multiline':
                return adoptEach(this, (shape as unknown as IntersectHook).intersect(this, options));
        }
        // A Vector is not a shape (P3.16)
        if (kindOf(shape) === 'vector') throw Errors.UNSUPPORTED_SHAPE_TYPE;
        reject1xShapes(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as Point[];
    }

    /**
     * Distance from a lower-ranked shape (Point, Segment, Line) to this shape, oriented from that shape:
     * the same result as <code>shape.distanceTo(this)</code> in 1.x. Lets the lower-ranked classes answer
     * <code>distanceTo()</code> by calling back, without importing this class (ADR 0001, section 3).
     * @param shape
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment from the shape to this shape]
     * @internal
     * @ignore
     */
    distanceFrom(shape: AnyShape, options?: ToleranceOptions): DistanceResult {
        if (isPoint(shape)) {
            return point2circle(shape, this, options);
        }
        if (isSegment(shape)) {
            return segment2circle(shape, this, options);
        }
        if (isLine(shape)) {
            const [distance, shortest_segment] = circle2line(this, shape, options);
            return [distance, shortest_segment.reverse()];
        }
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as DistanceResult;
    }

    /**
     * Calculate distance and shortest segment from circle to shape and return array [distance, shortest segment]
     * @param shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment between circle and shape (started at circle, ended at shape)]
     */
    distanceTo(shape: AnyShape | PlanarSet, options?: ToleranceOptions): DistanceResult {
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                const [distance, shortest_segment] = point2circle(shape as Point, this, options);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            case 'circle':
                return adoptDistance(this, circle2circle(this, shape as Circle, options));
            case 'line':
                return adoptDistance(this, circle2line(this, shape as Line, options));
            case 'segment': {
                const [distance, shortest_segment] = segment2circle(shape as Segment, this, options);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            case 'arc': {
                const [distance, shortest_segment] = arc2circle(shape as Arc, this, options);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            case 'planarset':
                return adoptDistance(this, shape2planarSet(this, shape as PlanarSet, undefined, options));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'rect':
            case 'polygon':
            case 'multiline':
                return adoptDistance(this, (shape as unknown as DistanceFromHook).distanceFrom(this, options));
        }
        rejectNonShape(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as DistanceResult;
    }

    /** Name of the type, <code>"circle"</code> */
    get name(): 'circle' {
        return 'circle';
    }

    /**
     * Return string to draw circle in svg
     * @param attrs - an object with attributes of svg circle element
     */
    svg(attrs: SVGAttributes = {}): string {
        return `\n<circle cx="${this.pc.x}" cy="${this.pc.y}" r="${this.r}"
                ${convertToString({fill: 'none', ...attrs})} />`;
    }
}

/**
 * Scale of a matrix that maps circles to circles: rotation, reflection, translation and even scale
 * @throws {Error} OPERATION_IS_NOT_SUPPORTED for any other matrix, it maps a circle to an ellipse
 */
export function uniformScale({a, b, c, d}: Matrix): number {
    // Images of the unit vectors: a circle stays a circle if they have equal length and are perpendicular.
    // Compared to the scale itself, so that a small or a large scale is not judged differently
    const x2 = a * a + b * b;
    const y2 = c * c + d * d;
    if (!EQ_0((x2 - y2) / (x2 + y2 || 1)) || !EQ_0((a * c + b * d) / (x2 + y2 || 1))) {
        throw Errors.OPERATION_IS_NOT_SUPPORTED;
    }
    return Math.sqrt(x2);
}

/** Constructor of a Circle subclass, as create() calls it */
type CircleConstructor<T> = new (pc: Point, r: number) => T;

// adopt() helpers (P3.8): pass results of another class through the receiver's adopt() hook.
// Arrays and [distance, segment] results are new objects built for this call, so they are updated
// in place. An owner without adopt() (a method borrowed with call(), as the compat Box does) keeps
// them unchanged. Each class module has its own copy on purpose: one shared helper sees every
// class at the same property read, which turned megamorphic and slowed distanceTo() and boolean
// operations by about 6% in mixed workloads.
// The owner is typed AdoptOwner: adopt() is missing on a borrowing owner.
/** Receiver of the adopt() helpers */
interface AdoptOwner {
    adopt?<T>(shape: T): T;
}

function adoptDistance(owner: object, result: DistanceResult): DistanceResult {
    if (result != null && result[1] != null && (owner as AdoptOwner).adopt !== undefined) {
        result[1] = (owner as AdoptOwner).adopt!(result[1]);
    }
    return result;
}

function adoptEach<T>(owner: object, list: T[]): T[] {
    if (list != null && (owner as AdoptOwner).adopt !== undefined) {
        for (let i = 0; i < list.length; i++) {
            const shape = list[i];
            if (shape != null) list[i] = (owner as AdoptOwner).adopt!(shape);
        }
    }
    return list;
}

function adoptOne<T>(owner: object, shape: T): T {
    return shape == null || (owner as AdoptOwner).adopt === undefined ? shape : (owner as AdoptOwner).adopt!(shape);
}

/**
 * True if the point (x, y) is inside the circle or on it, with the tolerance of Circle.contains()
 * @param options - comparison options, see {@link ToleranceOptions}
 */
function containsXY(circle: Circle, x: number, y: number, options?: ToleranceOptions): boolean {
    const dx = x - circle.pc.x;
    const dy = y - circle.pc.y;
    return LE(Math.sqrt(dx * dx + dy * dy), circle.r, options);
}
