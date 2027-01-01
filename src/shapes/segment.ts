/**
 * Created by Alex Bol on 3/10/2017.
 */

import {
    intersectRay2Segment,
    intersectSegment2Box,
    intersectSegment2Line,
    intersectSegment2Segment
} from '../algorithms/intersection_linear';
import {point2segment, segment2line, segment2segment, shape2planarSet} from '../algorithms/distance_linear';
import {convertToString} from '../utils/attributes';
import {Shape} from './shape';
import {Errors} from '../utils/errors';
import {
    KIND,
    kindOf,
    isArc,
    isBox,
    isRect,
    isCircle,
    isLine,
    isMultiline,
    isPoint,
    isPolygon,
    isRay,
    isSegment
} from '../utils/kind';
import {reject1xShapes, rejectNonShape} from '../utils/legacy';
import {EQ_0} from '../utils/utils';
import {Matrix} from '../math/matrix';
import {Box} from '../math/box';
import {Line} from './line';
import {Point} from './point';
import {Vector} from '../math/vector';
import type {SVGAttributes} from '../utils/attributes';
import type {PlanarSet} from '../data_structures/planar_set';
import type {AnyShape, DistanceResult, DistanceFromHook, IntersectHook, ToleranceOptions} from '../types';

/**
 * Class representing a segment
 *
 * @example
 * import {Point, Segment} from '@flatten-js/core';
 *
 * const segment = new Segment(0, 0, 10, 10);
 * const [point] = segment.intersect(new Segment(0, 10, 10, 0));
 * point.x; // => 5
 * segment.contains(new Point(2, 2)); // => true
 * segment.middle().y; // => 5
 *
 * const [distance, shortest] = segment.distanceTo(new Point(10, 13));
 * distance; // => 3
 * shortest.start.y; // => 10
 */
export class Segment extends Shape {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'segment' {
        return 'segment';
    }

    /** Start point */
    declare ps: Point;
    /** End point */
    declare pe: Point;

    /**
     * Segment may be constructed by two points, by four numbers (x1, y1, x2, y2),
     * by an array of four numbers, or by a segment-like object <code>{ps, pe}</code>
     * @param ps - start point
     * @param pe - end point
     */
    constructor(ps?: Point, pe?: Point);
    constructor(coords: [number, number, number, number]);
    constructor(x1: number, y1: number, x2: number, y2: number);
    constructor(seg: Segment);
    // Constructor arguments are parsed at runtime, as in 1.x; the overloads above are the typed forms
    constructor(...args: unknown[]) {
        super();
        // Brand checks are read inline here, not through isPoint()/isVector(): this read site sees
        // only points and vectors and stays monomorphic, while the shared helpers see every shape
        // type and are megamorphic in mixed workloads (ADR 0001, section 4)
        this.ps = new Point();
        this.pe = new Point();

        if (args.length === 0) {
            return;
        }

        if (args.length === 1 && args[0] instanceof Array && args[0].length === 4) {
            const coords = args[0];
            this.ps = new Point(coords[0], coords[1]);
            this.pe = new Point(coords[2], coords[3]);
            return;
        }

        if (args.length === 1 && args[0] instanceof Object && (args[0] as Segment).name === 'segment') {
            const {ps, pe} = args[0] as Segment;
            this.ps = new Point(ps.x, ps.y);
            this.pe = new Point(pe.x, pe.y);
            return;
        }

        // second point omitted issue #84
        if (args.length === 1 && args[0] != null && (args[0] as Point)[KIND] === 'point') {
            this.ps = (args[0] as Point).clone();
            return;
        }

        if (
            args.length === 2 &&
            args[0] != null &&
            (args[0] as Point)[KIND] === 'point' &&
            args[1] != null &&
            (args[1] as Point)[KIND] === 'point'
        ) {
            this.ps = (args[0] as Point).clone();
            this.pe = (args[1] as Point).clone();
            return;
        }

        if (args.length === 4) {
            this.ps = new Point(args[0] as number, args[1] as number);
            this.pe = new Point(args[2] as number, args[3] as number);
            return;
        }

        reject1xShapes(...args);
        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Builds a new Segment of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(start, end)</code>.
     */
    create(start: Point, end: Point): this {
        return new (this.constructor as SegmentConstructor<this>)(start, end);
    }

    /**
     * Return new cloned instance of segment
     */
    clone(): this {
        return this.create(this.start, this.end);
    }

    /**
     * Start point
     */
    get start(): Point {
        return this.ps;
    }

    /**
     * End point
     */
    get end(): Point {
        return this.pe;
    }

    /**
     * Returns array of start and end point
     */
    get vertices(): [Point, Point] {
        return [this.ps.clone(), this.pe.clone()];
    }

    /**
     * Length of a segment
     */
    get length(): number {
        return this.start.distanceTo(this.end)[0];
    }

    /**
     * Slope of the line - angle to axe x in radians from 0 to 2PI
     */
    get slope(): number {
        const vec = new Vector(this.start, this.end);
        return vec.slope;
    }

    /**
     * Bounding box
     */
    get box(): Box {
        return new Box(
            Math.min(this.start.x, this.end.x),
            Math.min(this.start.y, this.end.y),
            Math.max(this.start.x, this.end.x),
            Math.max(this.start.y, this.end.y)
        );
    }

    /**
     * Returns true if equals to query segment, false otherwise
     * @param seg - query segment
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    equalTo(seg: Segment, options?: ToleranceOptions): boolean {
        return this.ps.equalTo(seg.ps, options) && this.pe.equalTo(seg.pe, options);
    }

    /**
     * Returns true if segment contains point
     * @param pt Query point
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    contains(pt: Point, options?: ToleranceOptions): boolean {
        return EQ_0(point2segment(pt, this, options)[0], options);
    }

    /**
     * Returns array of intersection points between segment and other shape
     * @param shape - Shape of the one of supported types <br/>
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[] {
        if (isPoint(shape)) {
            return adoptEach(this, this.contains(shape, options) ? [shape] : []);
        }

        if (isLine(shape)) {
            return adoptEach(this, intersectSegment2Line(this, shape, options));
        }

        if (isRay(shape)) {
            return adoptEach(this, intersectRay2Segment(shape, this, options));
        }

        if (isSegment(shape)) {
            return adoptEach(this, intersectSegment2Segment(this, shape, options));
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            return adoptEach(this, intersectSegment2Box(this, shape, options));
        }

        // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
        if (isCircle(shape) || isArc(shape) || isPolygon(shape) || isMultiline(shape)) {
            return adoptEach(this, (shape as unknown as IntersectHook).intersect(this, options));
        }
        // A Vector is not a shape (P3.16)
        if (kindOf(shape) === 'vector') throw Errors.UNSUPPORTED_SHAPE_TYPE;
        reject1xShapes(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as Point[];
    }

    /**
     * Calculate distance and shortest segment from segment to shape and return as array [distance, shortest segment]
     * @param shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment between segment and shape (started at segment, ended at shape)]
     */
    distanceTo(shape: AnyShape | PlanarSet, options?: ToleranceOptions): DistanceResult {
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                const [dist, shortest_segment] = point2segment(shape as Point, this, options);
                return adoptDistance(this, [dist, shortest_segment.reverse()]);
            }
            case 'line':
                return adoptDistance(this, segment2line(this, shape as Line, options));
            case 'segment':
                return adoptDistance(this, segment2segment(this, shape as Segment, options));
            case 'planarset':
                return adoptDistance(this, shape2planarSet(this, shape as PlanarSet, undefined, options));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'circle':
            case 'arc':
            case 'rect':
            case 'polygon':
            case 'multiline':
                return adoptDistance(this, (shape as unknown as DistanceFromHook).distanceFrom(this, options));
        }
        rejectNonShape(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as DistanceResult;
    }

    /**
     * Returns unit vector in the direction from start to end
     */
    tangentInStart(): Vector {
        const vec = new Vector(this.start, this.end);
        return adoptOne(this, vec.normalize());
    }

    /**
     * Return unit vector in the direction from end to start
     */
    tangentInEnd(): Vector {
        const vec = new Vector(this.end, this.start);
        return adoptOne(this, vec.normalize());
    }

    /**
     * Returns new segment with swapped start and end points
     */
    reverse(): this {
        return this.create(this.end, this.start);
    }

    /**
     * When point belongs to segment, return array of two segments split by given point,
     * if point is inside segment. Returns clone of this segment if query point is incident
     * to start or end point of the segment. Returns empty array if point does not belong to segment
     * @param pt Query point
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    split(pt: Point, options?: ToleranceOptions): [this | null, this | null] {
        if (this.start.equalTo(pt, options)) return [null, this.clone()];

        if (this.end.equalTo(pt, options)) return [this.clone(), null];

        return [this.create(this.start, pt), this.create(pt, this.end)];
    }

    /**
     * Return middle point of the segment
     */
    middle(): Point {
        return adoptOne(this, new Point((this.start.x + this.end.x) / 2, (this.start.y + this.end.y) / 2));
    }

    /**
     * Get point at given length
     * @param length - The length along the segment
     */
    pointAtLength(length: number): Point | null {
        if (length > this.length || length < 0) return null;
        if (length == 0) return adoptOne(this, this.start);
        if (length == this.length) return adoptOne(this, this.end);
        const factor = length / this.length;
        return adoptOne(
            this,
            new Point(
                (this.end.x - this.start.x) * factor + this.start.x,
                (this.end.y - this.start.y) * factor + this.start.y
            )
        );
    }

    /** @internal */
    definiteIntegral(ymin = 0.0): number {
        const dx = this.end.x - this.start.x;
        const dy1 = this.start.y - ymin;
        const dy2 = this.end.y - ymin;
        return (dx * (dy1 + dy2)) / 2;
    }

    /**
     * Return new segment transformed using affine transformation matrix
     * @param matrix - affine transformation matrix
     * @returns transformed segment
     */
    transform(matrix: Matrix = new Matrix()): this {
        return this.create(this.ps.transform(matrix), this.pe.transform(matrix));
    }

    /**
     * Returns true if segment start is equal to segment end up to the tolerance
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    isZeroLength(options?: ToleranceOptions): boolean {
        return this.ps.equalTo(this.pe, options);
    }

    /**
     * Sort given array of points from segment start to end, assuming all points lay on the segment
     * @param pts - array of points
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns new array sorted
     */
    sortPoints(pts: Point[], options?: ToleranceOptions): Point[] {
        // All points of a zero-length segment coincide, and no line passes through it
        if (this.isZeroLength(options)) return pts.slice();
        const line = new Line(this.start, this.end, options);
        return line.sortPoints(pts);
    }

    /** Name of the type, <code>"segment"</code> */
    get name(): 'segment' {
        return 'segment';
    }

    /**
     * Return string to draw segment in svg
     * @param attrs - an object with attributes for svg path element,
     * like "stroke", "strokeWidth" <br/>
     * Defaults are stroke:"black", strokeWidth:"1"
     */
    svg(attrs: SVGAttributes = {}): string {
        return `\n<line x1="${this.start.x}" y1="${this.start.y}" x2="${this.end.x}" y2="${this.end.y}" ${convertToString(attrs)} />`;
    }
}

/** Constructor of a Segment subclass, as create() calls it */
type SegmentConstructor<T> = new (start: Point, end: Point) => T;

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
