/**
 * Created by Alex Bol on 2/18/2017.
 */

import {convertToString} from '../utils/attributes';
import type {Matrix} from '../math/matrix';
import {Shape} from './shape';
import {Errors} from '../utils/errors';
import {KIND, kindOf} from '../utils/kind';
import {rejectNonShape} from '../utils/legacy';
import {EQ, EQ_0, GT, LT} from '../utils/utils';
import {Box} from '../math/box';
import {Segment} from './segment';
import {point2line, point2segment, shape2planarSet} from '../algorithms/distance_linear';
import {Vector} from '../math/vector';
import type {SVGAttributes} from '../utils/attributes';
import type {Line} from './line';
import type {PlanarSet} from '../data_structures/planar_set';
import type {AnyShape, DistanceResult, DistanceFromHook, PointLike, ToleranceOptions} from '../types';

/**
 *
 * Class representing a point
 *
 * @example
 * import {Point, Segment} from '@flatten-js/core';
 *
 * const point = new Point(3, 4);
 * point.distanceTo(new Point(0, 0))[0]; // => 5
 * point.translate(1, -1).x; // => 4
 * point.on(new Segment(0, 0, 6, 8)); // => true
 */
export class Point extends Shape {
    /** x-coordinate (float number) */
    declare x: number;
    /** y-coordinate (float number) */
    declare y: number;

    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'point' {
        return 'point';
    }

    /**
     * Point may be constructed by two numbers, by array of two numbers, or from another point or any object
     * with numeric <code>x</code> and <code>y</code>, such as <code>box.center</code>
     * @param x - x-coordinate (float number)
     * @param y - y-coordinate (float number)
     */
    constructor(x?: number, y?: number);
    constructor(arr: [number, number]);
    constructor(pt: PointLike);
    // Constructor arguments are parsed at runtime, as in 1.x; the overloads above are the typed forms
    constructor(...args: unknown[]) {
        super();
        this.x = 0;
        this.y = 0;

        if (args.length === 0) {
            return;
        }

        if (args.length === 1 && args[0] instanceof Array && args[0].length === 2) {
            const arr = args[0];
            if (typeof arr[0] == 'number' && typeof arr[1] == 'number') {
                this.x = arr[0];
                this.y = arr[1];
                return;
            }
        }

        // A Point, or any other {x, y}, for example box.center. A Rect has x and y too, but it is not a point
        if (args.length === 1 && args[0] instanceof Object && kindOf(args[0]) !== 'rect') {
            const {x, y, name} = args[0] as Point;
            if (name === 'point' || (typeof x === 'number' && typeof y === 'number')) {
                this.x = x;
                this.y = y;
                return;
            }
        }

        if (args.length === 2) {
            if (typeof args[0] == 'number' && typeof args[1] == 'number') {
                this.x = args[0];
                this.y = args[1];
                return;
            }
        }
        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Returns bounding box of a point
     */
    get box(): Box {
        return new Box(this.x, this.y, this.x, this.y);
    }

    /**
     * Builds a new Point of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(x, y)</code>.
     */
    create(x: number, y: number): this {
        return new (this.constructor as PointConstructor<this>)(x, y);
    }

    /**
     * Return new cloned instance of point
     */
    clone(): this {
        return this.create(this.x, this.y);
    }

    /** Array with a copy of the point */
    get vertices(): [this] {
        return [this.clone()];
    }

    /**
     * Returns true if points are equal up to the tolerance, see {@link Utils.setTolerance}
     * @param pt Query point
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    equalTo(pt: PointLike, options?: ToleranceOptions): boolean {
        return EQ(this.x, pt.x, options) && EQ(this.y, pt.y, options);
    }

    /**
     * Defines predicate "less than" between points. Returns true if the point is less than query points, false otherwise <br/>
     * By definition point1 < point2 if {point1.y < point2.y || point1.y == point2.y && point1.x < point2.x <br/>
     * Numeric values compared with the tolerance, see {@link Utils.setTolerance}
     * @param pt Query point
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    lessThan(pt: PointLike, options?: ToleranceOptions): boolean {
        if (LT(this.y, pt.y, options)) return true;
        if (EQ(this.y, pt.y, options) && LT(this.x, pt.x, options)) return true;
        return false;
    }

    /**
     * Return new point transformed by affine transformation matrix
     * @param m - affine transformation matrix (a,b,c,d,tx,ty)
     */
    transform(m: Matrix): this {
        const [x, y] = m.transform([this.x, this.y]);
        return this.create(x, y);
    }

    /**
     * Returns projection point on given line
     * @param line Line this point be projected on
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    projectionOn(line: Line, options?: ToleranceOptions): this {
        if (this.equalTo(line.pt, options))
            // this point equal to line anchor point
            return this.clone();

        const vec = new Vector(this, line.pt);
        if (EQ_0(vec.cross(line.norm), options))
            // vector to point from anchor point collinear to normal vector
            return this.create(line.pt.x, line.pt.y);

        const dist = vec.dot(line.norm); // signed distance
        const proj_vec = line.norm.multiply(dist);
        return this.translate(proj_vec);
    }

    /**
     * Returns true if point belongs to the "left" semi-plane, which means, point belongs to the same semi plane where line normal vector points to
     * Return false if point belongs to the "right" semi-plane or to the line itself
     * @param line Query line
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    leftTo(line: Line, options?: ToleranceOptions): boolean {
        const vec = new Vector(line.pt, this);
        const onLeftSemiPlane = GT(vec.dot(line.norm), 0, options);
        return onLeftSemiPlane;
    }

    /**
     * Calculate distance and shortest segment from point to shape and return as array [distance, shortest segment]
     * @param shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment between point and shape (started at point, ended at shape)]
     */
    distanceTo(shape: AnyShape | PlanarSet, options?: ToleranceOptions): DistanceResult {
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                const pt = shape as Point;
                const dx = pt.x - this.x;
                const dy = pt.y - this.y;
                return adoptDistance(this, [Math.sqrt(dx * dx + dy * dy), new Segment(this, pt)]);
            }
            case 'line':
                return adoptDistance(this, point2line(this, shape as Line, options));
            case 'segment':
                return adoptDistance(this, point2segment(this, shape as Segment, options));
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
     * Returns true if point is on a shape, false otherwise
     * @param shape
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    on(shape: AnyShape | Point, options?: ToleranceOptions): boolean {
        // Brand read inline, not through the shared (megamorphic) isPoint(), see ADR 0001 section 4
        if (shape != null && (shape as Point)[KIND] === 'point') {
            return this.equalTo(shape as Point, options);
        }

        const other = shape as {contains?: (pt: Point, options?: ToleranceOptions) => boolean};
        if (other.contains && other.contains instanceof Function) {
            return other.contains(this, options);
        }

        throw Errors.UNSUPPORTED_SHAPE_TYPE;
    }

    /** Name of the type, <code>"point"</code> */
    get name(): 'point' {
        return 'point';
    }

    /**
     * Return string to draw point in svg as circle with radius "r" <br/>
     * Accept any valid attributes of svg elements as svg object
     * Defaults attribues are: <br/>
     * {
     *    r:"3",
     *    stroke:"black",
     *    strokeWidth:"1",
     *    fill:"red"
     * }
     * @param attrs - Any valid attributes of svg circle element, like "r", "stroke", "strokeWidth", "fill"
     */
    svg(attrs: SVGAttributes = {}): string {
        const {r: radius, ...rest} = attrs;
        const r = radius ?? 3; // default radius - 3
        return `\n<circle cx="${this.x}" cy="${this.y}" r="${r}"
            ${convertToString({fill: 'red', ...rest})} />`;
    }
}

/** Constructor of a Point subclass, as create() calls it */
type PointConstructor<T> = new (x: number, y: number) => T;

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
