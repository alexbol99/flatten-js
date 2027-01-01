/**
 * Created by Alex Bol on 2/20/2017.
 */
import {
    intersectLine2Box,
    intersectLine2Line,
    intersectRay2Line,
    intersectSegment2Line
} from '../algorithms/intersection_linear';
import {point2line, segment2line} from '../algorithms/distance_linear';
import {splitShapeByPoints} from '../algorithms/split';
import {Shape} from './shape';
import type {Matrix} from '../math/matrix';
import type {BoxLike} from '../algorithms/intersection_linear';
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
import {Box} from '../math/box';
import {Point} from './point';
import {Ray} from './ray';
import {Segment} from './segment';
import {Vector} from '../math/vector';
import type {SVGAttributes} from '../utils/attributes';
import type {AnyShape, DistanceResult, DistanceFromHook, IntersectHook, PointLike, ToleranceOptions} from '../types';

/**
 * Class representing a line
 *
 * @example
 * import {Line, Point, Vector} from '@flatten-js/core';
 *
 * const horizontal = new Line(new Point(0, 2), new Vector(0, 1)); // point and normal
 * const diagonal = new Line(new Point(0, 0), new Point(1, 1)); // two points
 * diagonal.intersect(horizontal)[0].x; // => 2
 * horizontal.parallelTo(diagonal); // => false
 */
export class Line extends Shape {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'line' {
        return 'line';
    }

    /** Point a line passes through */
    declare pt: Point;
    /**
     * Normal vector to a line <br/>
     * Vector is normalized (length == 1)<br/>
     * Its direction is kept as given (or, for two points, the direction from the first to the second
     * rotated 90 degrees counterclockwise), so it sets the direction of the line: split(), sortPoints()
     * and coord() follow it. (1.x documented norm * p >= 0 here, which was never enforced.)
     */
    declare norm: Vector;

    /**
     * Line may be constructed by point and normal vector or by two points that a line passes through
     * @param pt - point that a line passes through
     * @param norm - normal vector to a line or second point a line passes through
     */
    constructor(pt?: Point, norm?: Vector);
    constructor(norm: Vector, pt: Point);
    constructor(pt1: Point, pt2: Point);
    constructor(line: Line);
    /**
     * Used by the algorithms to pass on the options of their own call
     * @internal
     */
    constructor(pt1: Point, pt2: Point | Vector, options: ToleranceOptions | undefined);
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

        if (args.length === 1 && args[0] instanceof Object && (args[0] as Line).name === 'line') {
            const {pt, norm} = args[0] as Line;
            this.pt = new Point(pt);
            this.norm = new Vector(norm);
            return;
        }

        // Two arguments, or three with the internal options, which may be undefined
        if (args.length === 2 || (args.length === 3 && isOptions(args[2]))) {
            const options = args[2] as ToleranceOptions | undefined;
            // Typed as the union of what each test below accepts; the brand reads decide which one it is
            const a1 = args[0] as Point | Vector | null | undefined;
            const a2 = args[1] as Point | Vector | null | undefined;

            if (a1 != null && a1[KIND] === 'point' && a2 != null && a2[KIND] === 'point') {
                this.pt = a1;
                this.norm = Line.points2norm(a1, a2, options);
                return;
            }

            if (a1 != null && a1[KIND] === 'point' && a2 != null && a2[KIND] === 'vector') {
                if (EQ_0(a2.x, options) && EQ_0(a2.y, options)) {
                    throw Errors.ILLEGAL_PARAMETERS;
                }
                this.pt = a1.clone();
                this.norm = a2.clone();
                this.norm = this.norm.normalize();
                return;
            }

            if (a1 != null && a1[KIND] === 'vector' && a2 != null && a2[KIND] === 'point') {
                if (EQ_0(a1.x, options) && EQ_0(a1.y, options)) {
                    throw Errors.ILLEGAL_PARAMETERS;
                }
                this.pt = a2.clone();
                this.norm = a1.clone();
                this.norm = this.norm.normalize();
                return;
            }
        }

        reject1xShapes(...args);
        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Builds a new Line of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(pt, norm)</code>.
     */
    create(pt: Point, norm: Vector): this {
        return new (this.constructor as LineConstructor<this>)(pt, norm);
    }

    /**
     * Return new cloned instance of line
     */
    clone(): this {
        return this.create(this.pt, this.norm);
    }

    // The following members let a line be the shape of an edge
    /** Line has no start point */
    get start(): undefined {
        return undefined;
    }

    /**
     * Line has no end point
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
     * Returns infinite box
     */
    get box(): Box {
        return new Box(
            Number.NEGATIVE_INFINITY,
            Number.NEGATIVE_INFINITY,
            Number.POSITIVE_INFINITY,
            Number.POSITIVE_INFINITY
        );
    }

    /**
     * Middle point is undefined
     */
    get middle(): undefined {
        return undefined;
    }

    /**
     * Slope of the line - angle in radians between line and axe x from 0 to 2PI
     * @returns slope of the line
     */
    get slope(): number {
        const vec = new Vector(this.norm.y, -this.norm.x);
        return vec.slope;
    }

    /**
     * Get coefficients [A,B,C] of a standard line equation in the form Ax + By = C
     * @returns array of coefficients
     */
    get standard(): [A: number, B: number, C: number] {
        const A = this.norm.x;
        const B = this.norm.y;
        const C = this.norm.dot(new Vector(this.pt.x, this.pt.y));

        return [A, B, C];
    }

    /**
     * Return true if parallel or incident to other line
     * @param other_line - line to check
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    parallelTo(other_line: Line, options?: ToleranceOptions): boolean {
        return EQ_0(this.norm.cross(other_line.norm), options);
    }

    /**
     * Returns true if incident to other line
     * @param other_line - line to check
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    incidentTo(other_line: Line, options?: ToleranceOptions): boolean {
        return this.parallelTo(other_line, options) && this.pt.on(other_line, options);
    }

    /**
     * Returns true if point belongs to line
     * @param pt Query point
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    contains(pt: Point, options?: ToleranceOptions): boolean {
        if (this.pt.equalTo(pt, options)) {
            return true;
        }
        /* Line contains point if vector to point is orthogonal to the line normal vector */
        const vec = new Vector(this.pt, pt);
        return EQ_0(this.norm.dot(vec), options);
    }

    /**
     * Return coordinate of the point that lies on the line in the transformed
     * coordinate system where center is the projection of the point(0,0) to
     * the line and axe y is collinear to the normal vector. <br/>
     * This method assumes that point lies on the line and does not check it
     * @param pt - point on a line
     */
    coord(pt: PointLike): number {
        return new Vector(pt.x, pt.y).cross(this.norm);
    }

    /**
     * Returns array of intersection points
     * @param shape - shape to intersect with
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[] {
        if (isPoint(shape)) {
            return adoptEach(this, this.contains(shape, options) ? [shape] : []);
        }

        if (isLine(shape)) {
            return adoptEach(this, intersectLine2Line(this, shape, options));
        }

        if (isRay(shape)) {
            return adoptEach(this, intersectRay2Line(shape, this, options));
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            return adoptEach(this, intersectLine2Box(this, shape, options));
        }

        if (isSegment(shape)) {
            return adoptEach(this, intersectSegment2Line(shape, this, options));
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
     * Calculate distance and shortest segment from line to shape and returns array [distance, shortest_segment]
     * @param shape Shape of the one of the types Point, Circle, Segment, Arc, Rect, Polygon
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    distanceTo(shape: AnyShape, options?: ToleranceOptions): DistanceResult {
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                const [distance, shortest_segment] = point2line(shape as Point, this, options);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            case 'segment': {
                const [distance, shortest_segment] = segment2line(shape as Segment, this, options);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'circle':
            case 'arc':
            case 'rect':
            case 'polygon':
                return adoptDistance(this, (shape as unknown as DistanceFromHook).distanceFrom(this, options));
        }
        rejectNonShape(shape);
        // Other shapes (line, ray, multiline, planar set) are not supported: undefined, as in 1.x
        return undefined as unknown as DistanceResult;
    }

    /**
     * Split line with a point or array of points and return array of shapes ordered along the line
     * (in the direction of the line, i.e. the normal vector rotated clockwise).<br/>
     * Split by one point returns two opposite rays: the first ray goes from the point backward to infinity,
     * the second one goes from the point forward. Split by array of points returns
     * [ray, segment, ..., segment, ray], so the result may be passed to the Multiline constructor.<br/>
     * Assumed (but not checked) that all points lay on the line
     * @param pt - point or points to split at
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    split(pt: Point | Point[], options?: ToleranceOptions): Array<Ray | Segment | this> {
        if (isPoint(pt)) {
            // Issue #267: the leading ray must have the opposite normal, otherwise both rays coincide
            return adoptEach(this, [new Ray(pt, this.norm.invert()), new Ray(pt, this.norm)]);
        }
        // Shared with Multiline (ADR 0001, section 2): finite pieces as segments, the two infinite ends as null
        if (pt.length === 0) {
            return adoptEach(this, [this.clone()]);
        }
        // For a line the pieces are segments between two nulls, which are replaced by rays below
        const pieces = splitShapeByPoints(this, pt, options) as Array<Segment | Ray | null>;
        // [null, null] when all points coincide: both rays start at the first point
        const first = pieces.length > 2 ? (pieces[1] as Segment).start : this.sortPoints(pt)[0];
        const last = pieces.length > 2 ? (pieces[pieces.length - 2] as Segment).end : first;
        pieces[0] = new Ray(first, this.norm.invert());
        pieces[pieces.length - 1] = new Ray(last, this.norm);
        return adoptEach(this, pieces as Array<Segment | Ray>);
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
     * Return new line transformed by affine transformation matrix
     * @param m - affine transformation matrix (a,b,c,d,tx,ty)
     * @throws {TypeError} <code>Errors.ILLEGAL_PARAMETERS</code> if the transformation collapses the line to a point
     */
    transform(m: Matrix): this {
        // The normal is not a tangent vector: transforming it with the matrix itself is wrong
        // for anything but rotation and uniform scale. The cofactor matrix maps it to the
        // perpendicular of the transformed tangent (also for shear, non-uniform scale and reflection).
        const norm = this.norm.transform(m.cofactor());
        // Direction collapsed to a point (e.g. scale(0, 1) on a vertical line): no line left
        if (norm.isZeroLength()) {
            throw Errors.ILLEGAL_PARAMETERS;
        }
        // Line normal must be a unit vector
        return this.create(this.pt.transform(m), norm.normalize());
    }

    /**
     * Sort given array of points that lay on a line with respect to coordinate on a line
     * The method assumes that points lay on the line and does not check this
     * @param pts - array of points
     * @returns new array sorted
     */
    sortPoints(pts: Point[]): Point[] {
        return pts.slice().sort((pt1, pt2) => {
            if (this.coord(pt1) < this.coord(pt2)) {
                return -1;
            }
            if (this.coord(pt1) > this.coord(pt2)) {
                return 1;
            }
            return 0;
        });
    }

    /** Name of the type, <code>"line"</code> */
    get name(): 'line' {
        return 'line';
    }

    /**
     * Return string to draw svg segment representing line inside given box
     * @param box Box representing drawing area
     * @param attrs - an object with attributes of svg circle element
     */
    svg(box: BoxLike, attrs: SVGAttributes = {}): string {
        const ip = intersectLine2Box(this, box);
        if (ip.length === 0) return '';
        const ps = ip[0];
        let pe = ip.length === 2 ? ip[1] : ip.find(pt => !pt.equalTo(ps));
        if (pe === undefined) pe = ps;
        const segment = new Segment(ps, pe);
        return segment.svg(attrs);
    }

    /** @internal */
    static points2norm(pt1: Point, pt2: Point, options?: ToleranceOptions): Vector {
        if (pt1.equalTo(pt2, options)) {
            throw Errors.ILLEGAL_PARAMETERS;
        }
        const vec = new Vector(pt1, pt2);
        const unit = vec.normalize();
        return unit.rotate90CCW();
    }
}

/** Third constructor argument: options of the calling algorithm. Anything else is still an illegal argument */
function isOptions(arg: unknown): boolean {
    return arg === undefined || (typeof arg === 'object' && arg !== null && 'tolerance' in arg);
}

/** Constructor of a Line subclass, as create() calls it */
type LineConstructor<T> = new (pt: Point, norm: Vector) => T;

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
