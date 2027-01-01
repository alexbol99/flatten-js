import {
    intersectLine2Box,
    intersectRay2Box,
    intersectRay2Line,
    intersectRay2Ray,
    intersectRay2Segment
} from '../algorithms/intersection_linear';
import {Shape} from './shape';
import {Point} from './point';
import {Errors} from '../utils/errors';
import {
    KIND,
    isArc,
    isBox,
    isRect,
    isCircle,
    isLine,
    isMultiline,
    isPoint,
    isPolygon,
    isRay,
    isSegment,
    kindOf
} from '../utils/kind';
import {reject1xShapes} from '../utils/legacy';
import {EQ_0, GE} from '../utils/utils';
import {Box} from '../math/box';
import {Line} from './line';
import {Segment} from './segment';
import {Vector} from '../math/vector';
import type {Matrix} from '../math/matrix';
import type {BoxLike} from '../algorithms/intersection_linear';
import type {SVGAttributes} from '../utils/attributes';
import type {AnyShape, IntersectHook, PointLike, ToleranceOptions} from '../types';

/**
 * Class representing a ray (a half-infinite line).
 *
 * @example
 * import {Point, Ray, Segment, Vector} from '@flatten-js/core';
 *
 * // The normal (0, 1) points up, so the ray goes to the right
 * const ray = new Ray(new Point(0, 0), new Vector(0, 1));
 * ray.contains(new Point(100, 0)); // => true
 * ray.contains(new Point(-1, 0)); // => false
 * ray.intersect(new Segment(5, -5, 5, 5))[0].x; // => 5
 */
export class Ray extends Shape {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'ray' {
        return 'ray';
    }

    /** Start point of the ray */
    declare pt: Point;
    /** Normal vector of the ray, orthogonal to its direction (not required to be a unit vector) */
    declare norm: Vector;

    /**
     * Ray may be constructed by setting an <b>origin</b> point and a <b>normal</b> vector, so that any point <b>x</b>
     * on a ray fit an equation: <br />
     *  (<b>x</b> - <b>origin</b>) * <b>vector</b> = 0 <br />
     * Ray defined by constructor is a right semi-infinite line with respect to the normal vector <br/>
     * If normal vector is omitted ray is considered horizontal (normal vector is (0,1)). <br/>
     * Don't be confused: direction of the normal vector is orthogonal to the ray <br/>
     * @param pt - start point
     * @param norm - normal vector
     */
    constructor(pt?: Point, norm?: Vector);
    constructor(ray: Ray);
    // Constructor arguments are parsed at runtime, as in 1.x; the overloads above are the typed forms
    constructor(...args: unknown[]) {
        super();
        // Brand checks are read inline here, not through isPoint()/isVector(): this read site sees
        // only points and vectors and stays monomorphic, while the shared helpers see every shape
        // type and are megamorphic in mixed workloads (ADR 0001, section 4)
        this.pt = new Point();
        this.norm = new Vector(0, 1);

        if (args.length === 0) {
            return;
        }

        // A ray or its JSON
        if (args.length === 1 && args[0] instanceof Object && (args[0] as Ray).name === 'ray') {
            const {pt, norm} = args[0] as Ray;
            this.pt = new Point(pt.x, pt.y);
            this.norm = new Vector(norm.x, norm.y);
            return;
        }

        if (args.length >= 1 && args[0] != null && (args[0] as Point)[KIND] === 'point') {
            this.pt = (args[0] as Point).clone();
        } else {
            reject1xShapes(args[0]);
        }

        if (args.length === 1) {
            return;
        }

        if (args.length === 2 && args[1] != null && (args[1] as Vector)[KIND] === 'vector') {
            this.norm = (args[1] as Vector).clone();
            return;
        }

        reject1xShapes(...args);
        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Builds a new Ray of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(pt, norm)</code>.
     */
    create(pt: Point, norm: Vector): this {
        return new (this.constructor as RayConstructor<this>)(pt, norm);
    }

    /**
     * Return new cloned instance of ray
     */
    clone(): this {
        return this.create(this.pt, this.norm);
    }

    /**
     * Slope of the ray - angle in radians between ray and axe x from 0 to 2PI
     * @returns slope of the line
     */
    get slope(): number {
        const vec = new Vector(this.norm.y, -this.norm.x);
        return vec.slope;
    }

    /**
     * Returns half-infinite bounding box of the ray
     * @returns bounding box
     */
    get box(): Box {
        const slope = this.slope;
        return new Box(
            slope > Math.PI / 2 && slope < (3 * Math.PI) / 2 ? Number.NEGATIVE_INFINITY : this.pt.x,
            slope >= 0 && slope <= Math.PI ? this.pt.y : Number.NEGATIVE_INFINITY,
            slope >= Math.PI / 2 && slope <= (3 * Math.PI) / 2 ? this.pt.x : Number.POSITIVE_INFINITY,
            (slope >= Math.PI && slope <= 2 * Math.PI) || slope === 0 ? this.pt.y : Number.POSITIVE_INFINITY
        );
    }

    /**
     * Return ray start point
     * @returns ray start point
     */
    get start(): Point {
        return this.pt;
    }

    /**
     * Ray has no end point?
     */
    get end(): undefined {
        return undefined;
    }

    /**
     * Return positive infinity number as length
     */
    get length(): number {
        return Number.POSITIVE_INFINITY;
    }

    /**
     * Returns true if point belongs to ray
     * @param pt Query point
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    contains(pt: Point, options?: ToleranceOptions): boolean {
        if (this.pt.equalTo(pt, options)) {
            return true;
        }
        /* Ray contains point if vector to point is orthogonal to the ray normal vector
            and cross product from vector to point is positive */
        // The normal may have any length: divide by it, so that distances are compared with the tolerance
        const vec = new Vector(this.pt, pt).multiply(1 / this.norm.length);
        return EQ_0(vec.dot(this.norm), options) && GE(vec.cross(this.norm), 0, options);
    }

    /**
     * Return coordinate of the point that lies on the ray in the transformed
     * coordinate system where center is the projection of the point(0,0) to
     * the line containing this ray and axe y is collinear to the normal vector. <br/>
     * This method assumes that point lies on the ray
     * @param pt - point on a ray
     */
    coord(pt: PointLike): number {
        return new Vector(pt.x, pt.y).cross(this.norm);
    }

    /**
     * Split ray with point and return array of segment and new ray
     * @param pt
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    split(pt: Point, options?: ToleranceOptions): [] | [this] | [Segment, this] {
        if (!this.contains(pt, options)) return [];

        // A copy, not the ray itself, like the other pieces (2.0; 1.x returned this ray)
        if (this.pt.equalTo(pt, options)) {
            return [this.clone()];
        }

        return [adoptOne(this, new Segment(this.pt, pt)), this.create(pt, this.norm)];
    }

    /**
     * Returns array of intersection points between ray and another shape
     * @param shape - Shape to intersect with ray
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns array of intersection points
     */
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[] {
        if (isPoint(shape)) {
            return adoptEach(this, this.contains(shape, options) ? [shape] : []);
        }

        if (isSegment(shape)) {
            return adoptEach(this, intersectRay2Segment(this, shape, options));
        }

        if (isLine(shape)) {
            return adoptEach(this, intersectRay2Line(this, shape, options));
        }

        if (isRay(shape)) {
            return adoptEach(this, intersectRay2Ray(this, shape, options));
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            return adoptEach(this, intersectRay2Box(this, shape, options));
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
     * Return new line rotated by angle
     * @param angle - angle in radians
     * @param center - center of rotation
     */
    rotate(angle: number, center: PointLike = new Point()): this {
        return this.create(this.pt.rotate(angle, center), this.norm.rotate(angle));
    }

    /**
     * Return new ray transformed by affine transformation matrix
     * @param m - affine transformation matrix (a,b,c,d,tx,ty)
     * @throws {TypeError} <code>Errors.ILLEGAL_PARAMETERS</code> if the transformation collapses the ray to a point
     */
    transform(m: Matrix): this {
        // The normal is not a tangent vector: use the cofactor matrix to get the perpendicular
        // of the transformed tangent, which keeps the ray direction right under reflection too.
        const norm = this.norm.transform(m.cofactor());
        // Direction collapsed to a point: no ray left
        if (norm.isZeroLength()) {
            throw Errors.ILLEGAL_PARAMETERS;
        }
        // Ray keeps the length of its original normal (it is not required to be a unit vector).
        // Rescaling by length ratio leaves the normal unchanged for identity and translation
        return this.create(this.pt.transform(m), norm.multiply(this.norm.length / norm.length));
    }

    /** Name of the type, <code>"ray"</code> */
    get name(): 'ray' {
        return 'ray';
    }

    /**
     * Return string to draw svg segment representing ray inside given box
     * @param box Box representing drawing area
     * @param attrs - an object with attributes of svg segment element
     */
    svg(box: BoxLike, attrs: SVGAttributes = {}): string {
        const line = new Line(this.pt, this.norm);
        const ip = line.sortPoints(intersectLine2Box(line, box).filter(pt => this.contains(pt)));
        if (ip.length === 0) return '';
        // A ray that starts outside the box is drawn from the point where it enters the box
        const {x, y} = this.pt;
        const inside = x >= box.xmin && x <= box.xmax && y >= box.ymin && y <= box.ymax;
        const segment = new Segment(inside ? this.pt : ip[0], ip[ip.length - 1]);
        return segment.svg(attrs);
    }
}

/** Constructor of a Ray subclass, as create() calls it */
type RayConstructor<T> = new (pt: Point, norm: Vector) => T;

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
