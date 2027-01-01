import {convertToString} from '../utils/attributes';
import {Shape} from './shape';
import type {ShapeJSON} from './shape';
import {Point} from './point';
import {Segment} from './segment';
import {Box} from '../math/box';
import {Matrix} from '../math/matrix';
import {Polygon} from './polygon';
import {Errors} from '../utils/errors';
import {KIND, kindOf, isArc, isBox, isCircle, isLine, isPoint, isRect, isSegment} from '../utils/kind';
import {reject1xShapes} from '../utils/legacy';
import {LT, getTolerance} from '../utils/utils';
import {point2segment} from '../algorithms/distance_linear';
import {
    boxToSegments,
    intersectBox2Box,
    intersectLine2Box,
    intersectRay2Box,
    intersectSegment2Box
} from '../algorithms/intersection_linear';
import {intersectArc2Box, intersectCircle2Box} from '../algorithms/intersection_curves';
import type {SVGAttributes} from '../utils/attributes';
import type {Line} from './line';
import type {Ray} from './ray';
import type {Circle} from './circle';
import type {Arc} from './arc';
import type {Multiline} from './multiline';
import type {PlanarSet} from '../data_structures/planar_set';
import type {AnyShape, DistanceResult, PointLike, ToleranceOptions} from '../types';

const inRange = (v: number, min: number, max: number, margin: number) => v >= min - margin && v <= max + margin;

/**
 * Members Rect inherits from Shape, without <code>rotate()</code> and <code>transform()</code>: Rect
 * overrides both to return a Polygon, which does not fit the <code>this</code> return type of Shape's
 * methods.
 */
// A class declaration that emits no code, so that Rect can extend its type.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- used as a type only (typeof ShapeWithoutRotate)
declare abstract class ShapeWithoutRotate {
    /** Hook for results of another class than this one, see {@link Shape#adopt} */
    adopt<T>(shape: T): T;
    get name(): string;
    get box(): Box;
    clone(): this;
    translate(...args: [PointLike] | [number, number]): this;
    scale(sx: number, sy: number): this;
    /** Returns the own fields of the rectangle and its name, for <code>JSON.stringify()</code> */
    toJSON(): ShapeJSON;
    svg(attrs?: unknown): string;
}

/**
 * Class Rect represents an axis-aligned rectangle shape, given by its corner <code>(x, y)</code>,
 * <code>width</code> and <code>height</code>. <br/>
 * It replaces the 1.x use of {@link Box} as a shape: Box is now only a bounding box.
 * <code>translate</code> and <code>scale</code> return a Rect; <code>rotate</code> and <code>transform</code>
 * may turn the rectangle, so they return a {@link Polygon}.
 *
 * @example
 * import {Point, Rect, Segment} from '@flatten-js/core';
 *
 * const rect = new Rect(0, 0, 10, 5); // x, y, width, height
 * rect.contains(new Point(10, 5)); // => true
 * rect.intersect(new Segment(-5, 2, 15, 2)).length; // => 2
 * rect.rotate(Math.PI / 4).area(); // => 50
 */
// The base is Shape, typed as ShapeWithoutRotate: the emitted code is `extends Shape`, so the runtime
// class chain and `rect instanceof Shape` are unchanged; only the type differs (P3.14: the published
// declarations cannot carry the @ts-expect-error the two overrides needed before).
export class Rect extends (Shape as unknown as typeof ShapeWithoutRotate) {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'rect' {
        return 'rect';
    }

    /** x coordinate of the corner */
    declare x: number;
    /** y coordinate of the corner */
    declare y: number;
    /** Width along the x axis */
    declare width: number;
    /** Height along the y axis */
    declare height: number;

    /**
     * Rect may be constructed by
     * - nothing: a rectangle of zero size at the origin
     * - x, y, width, height
     * - an object with <code>x, y, width, height</code>, like the result of <code>toJSON()</code>
     * - a box (an object with <code>xmin, ymin, xmax, ymax</code>, such as <code>shape.box</code>)
     */
    constructor();
    constructor(x: number, y: number, width: number, height: number);
    constructor(rect: {x: number; y: number; width: number; height: number});
    constructor(box: Box | {xmin: number; ymin: number; xmax: number; ymax: number});
    // Constructor arguments are parsed at runtime; the overloads above are the typed forms
    constructor(...args: unknown[]) {
        super();
        this.x = 0;
        this.y = 0;
        this.width = 0;
        this.height = 0;

        if (args.length === 0) {
            return;
        }

        if (args.length === 4 && args.every(arg => typeof arg === 'number')) {
            [this.x, this.y, this.width, this.height] = args as number[];
            return;
        }

        if (args.length === 1 && args[0] instanceof Object) {
            // Rect-like or box-like object: the checks below read the fields it has
            const {x, y, width, height, xmin, ymin, xmax, ymax} = args[0] as Partial<
                Record<'x' | 'y' | 'width' | 'height' | 'xmin' | 'ymin' | 'xmax' | 'ymax', number>
            >;
            if ([x, y, width, height].every(v => typeof v === 'number')) {
                this.x = x!;
                this.y = y!;
                this.width = width!;
                this.height = height!;
                return;
            }
            if ([xmin, ymin, xmax, ymax].every(v => typeof v === 'number')) {
                this.x = xmin!;
                this.y = ymin!;
                this.width = xmax! - xmin!;
                this.height = ymax! - ymin!;
                return;
            }
        }

        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Minimal x coordinate
     */
    get xmin(): number {
        return this.width < 0 ? this.x + this.width : this.x;
    }

    /**
     * Minimal y coordinate
     */
    get ymin(): number {
        return this.height < 0 ? this.y + this.height : this.y;
    }

    /**
     * Maximal x coordinate
     */
    get xmax(): number {
        return this.width < 0 ? this.x : this.x + this.width;
    }

    /**
     * Maximal y coordinate
     */
    get ymax(): number {
        return this.height < 0 ? this.y : this.y + this.height;
    }

    /**
     * Builds a new Rect of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(x, y, width, height)</code>.
     */
    create(x: number, y: number, width: number, height: number): this {
        return new (this.constructor as RectConstructor<this>)(x, y, width, height);
    }

    /**
     * Return new cloned instance of rectangle
     */
    clone(): this {
        return this.create(this.x, this.y, this.width, this.height);
    }

    /**
     * Center of the rectangle
     */
    get center(): Point {
        return new Point((this.xmin + this.xmax) / 2, (this.ymin + this.ymax) / 2);
    }

    /**
     * Bounding box of the rectangle
     */
    get box(): Box {
        return new Box(this.xmin, this.ymin, this.xmax, this.ymax);
    }

    /**
     * Corners of the rectangle, counterclockwise from the lower left one
     */
    toPoints(): Point[] {
        return adoptEach(this, [
            new Point(this.xmin, this.ymin),
            new Point(this.xmax, this.ymin),
            new Point(this.xmax, this.ymax),
            new Point(this.xmin, this.ymax)
        ]);
    }

    /**
     * Sides of the rectangle, counterclockwise from the lower left corner
     */
    toSegments(): Segment[] {
        return adoptEach(this, boxToSegments(this));
    }

    /**
     * Return true if rectangle contains shape: no point of shape lies outside the rectangle
     * @param shape - test shape
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    contains(shape: AnyShape | Box, options?: ToleranceOptions): boolean {
        // These tests are exact by default, as in 1.x; a tolerance given to the call widens the rectangle
        const margin = options?.tolerance === undefined ? 0 : getTolerance(options);
        if (isPoint(shape)) {
            return inRange(shape.x, this.xmin, this.xmax, margin) && inRange(shape.y, this.ymin, this.ymax, margin);
        }

        if (isSegment(shape)) {
            return shape.vertices.every(vertex => this.contains(vertex, options));
        }

        if (isRect(shape) || isBox(shape)) {
            // Every corner of the other rectangle lies inside this one
            return (
                inRange(shape.xmin, this.xmin, this.xmax, margin) &&
                inRange(shape.xmax, this.xmin, this.xmax, margin) &&
                inRange(shape.ymin, this.ymin, this.ymax, margin) &&
                inRange(shape.ymax, this.ymin, this.ymax, margin)
            );
        }

        if (isCircle(shape)) {
            return this.contains(shape.box, options);
        }

        if (isArc(shape)) {
            return (
                shape.vertices.every(vertex => this.contains(vertex, options)) &&
                this.toSegments().every(segment => shape.intersect(segment, options).length === 0)
            );
        }

        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'line':
            case 'ray':
                return false;
            case 'multiline':
                return (shape as Multiline).toShapes().every(shape => this.contains(shape, options));
            case 'polygon':
                return this.contains((shape as Polygon).box, options);
        }
        // A Vector is not a shape (P3.16)
        if (kindOf(shape) === 'vector') throw Errors.UNSUPPORTED_SHAPE_TYPE;
        reject1xShapes(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as boolean;
    }

    /**
     * Returns array of intersection points between the boundary of the rectangle and other shape
     * @param shape - Shape of the one of supported types
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[] {
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point':
                return adoptEach(this, this.contains(shape, options) ? [shape as Point] : []);
            case 'segment':
                return adoptEach(this, intersectSegment2Box(shape as Segment, this, options));
            case 'line':
                return adoptEach(this, intersectLine2Box(shape as Line, this, options));
            case 'ray':
                return adoptEach(this, intersectRay2Box(shape as Ray, this, options));
            case 'circle':
                return adoptEach(this, intersectCircle2Box(shape as Circle, this, options));
            case 'arc':
                return adoptEach(this, intersectArc2Box(shape as Arc, this, options));
            case 'rect':
                return adoptEach(this, intersectBox2Box(this, shape as Rect, options));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'polygon':
            case 'multiline':
                return adoptEach(this, (shape as Polygon | Multiline).intersect(this, options));
        }
        // A Vector is not a shape (P3.16)
        if (kindOf(shape) === 'vector') throw Errors.UNSUPPORTED_SHAPE_TYPE;
        reject1xShapes(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as Point[];
    }

    /**
     * Distance from a lower-ranked shape (Point, Segment, Line, Circle, Arc) to this shape, oriented from that shape.
     * Same result as 1.x <code>shape.distanceTo(box)</code>, which measured the distance to <code>new Polygon(box)</code>:
     * the nearest of the four sides, in the order of <code>toSegments()</code>.
     * @param shape
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment from the shape to this shape]
     * @internal
     */
    distanceFrom(shape: AnyShape, options?: ToleranceOptions): DistanceResult {
        const point = isPoint(shape);
        if (!point && !isSegment(shape) && !isLine(shape) && !isCircle(shape) && !isArc(shape)) {
            // Other shapes are not supported: undefined, as in 1.x
            return undefined as unknown as DistanceResult;
        }
        let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
        for (const side of this.toSegments()) {
            // The check above is kept in a boolean, which does not narrow
            const [dist, shortest_segment] = point
                ? point2segment(shape as Point, side, options)
                : (shape as Segment | Line | Circle | Arc).distanceTo(side, options);
            if (LT(dist, min_dist_and_segment[0], options)) {
                min_dist_and_segment = [dist, shortest_segment];
            }
        }
        return min_dist_and_segment;
    }

    /**
     * Calculate distance and shortest segment from rectangle to shape and return as array [distance, shortest segment]
     * @param shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance from rectangle to shape, shortest segment between rectangle and shape
     * (started at rectangle, ended at shape)]
     */
    distanceTo(shape: AnyShape | PlanarSet, options?: ToleranceOptions): DistanceResult {
        // The four sides always give a closer result: the null segment is never returned
        let shortestDistanceInfo = [Number.MAX_SAFE_INTEGER, null] as unknown as DistanceResult;
        for (const side of this.toSegments()) {
            const distanceInfo = side.distanceTo(shape, options);
            if (distanceInfo[0] < shortestDistanceInfo[0]) {
                shortestDistanceInfo = distanceInfo;
            }
        }
        return adoptDistance(this, shortestDistanceInfo);
    }

    /**
     * Return new rectangle translated by vector or by (dx, dy)
     * @param args - vector or two numbers
     */
    translate(...args: [PointLike] | [number, number]): this {
        // Cast: TypeScript cannot spread a union of tuples into a rest parameter typed with the same union
        const {tx, ty} = new Matrix().translate(...(args as [number, number]));
        return this.create(this.x + tx, this.y + ty, this.width, this.height);
    }

    /**
     * Return new rectangle scaled relative to the origin
     * @param sx - scale along x
     * @param sy - scale along y
     */
    scale(sx: number, sy: number): this {
        const {xmin, ymin, xmax, ymax} = this.box.transform(new Matrix().scale(sx, sy));
        return this.create(xmin, ymin, xmax - xmin, ymax - ymin);
    }

    /**
     * Return new polygon: the rectangle rotated by angle around center
     * @param angle - angle in radians, positive is counterclockwise
     * @param [center=(0,0)] center
     */
    // Returns a Polygon, not a Rect (ADR 0001, section 6): a rotated rectangle is not axis-aligned,
    // so this override does not keep the `this` return type of Shape.rotate() (see ShapeWithoutRotate)
    rotate(angle = 0, center: PointLike | undefined = undefined): Polygon {
        return adoptOne(this, new Polygon(this).rotate(angle, center));
    }

    /**
     * Return new polygon: the rectangle transformed by an affine matrix
     * @param [m] - affine transformation matrix
     */
    // Returns a Polygon, not a Rect, as rotate() does
    transform(m: Matrix = new Matrix()): Polygon {
        return adoptOne(this, new Polygon(this).transform(m));
    }

    /** Name of the type, <code>"rect"</code> */
    get name(): 'rect' {
        return 'rect';
    }

    /**
     * Return string to draw rectangle in svg
     * @param attrs - an object with attributes of svg rectangle element
     */
    svg(attrs: SVGAttributes = {}): string {
        return `\n<rect x="${this.xmin}" y="${this.ymin}" width="${this.xmax - this.xmin}" height="${this.ymax - this.ymin}"
                ${convertToString({fill: 'none', ...attrs})} />`;
    }
}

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

/** Constructor of a Rect subclass, as create() calls it */
type RectConstructor<T> = new (x: number, y: number, width: number, height: number) => T;
