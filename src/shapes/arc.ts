/**
 * Created by Alex Bol on 3/10/2017.
 */

import {convertToString} from '../utils/attributes';
import {Shape} from './shape';
import {Point} from './point';
import {Vector} from '../math/vector';
import {Segment} from './segment';
import {Box} from '../math/box';
import {Circle, uniformScale} from './circle';
import {Matrix} from '../math/matrix';
import {PIx2} from '../utils/constants';
import {KIND, kindOf} from '../utils/kind';
import {EQ, EQ_0, LE, searchMargin} from '../utils/utils';
import {Errors} from '../utils/errors';
import {reject1xShapes, rejectNonShape} from '../utils/legacy';
import {shape2planarSet} from '../algorithms/distance_linear';
import {point2arc, segment2arc, arc2line, arc2circle, arc2arc} from '../algorithms/distance_curves';
import {
    intersectLine2Arc,
    intersectRay2Arc,
    intersectSegment2Arc,
    intersectArc2Circle,
    intersectArc2Box,
    intersectArc2Arc
} from '../algorithms/intersection_curves';
import type {SVGAttributes} from '../utils/attributes';
import type {Line} from './line';
import type {Ray} from './ray';
import type {Rect} from './rect';
import type {PlanarSet} from '../data_structures/planar_set';
import type {AnyShape, DistanceResult, DistanceFromHook, IntersectHook, ToleranceOptions} from '../types';

/**
 * Class representing a circular arc
 *
 * @example
 * import {Arc, CCW, Point} from '@flatten-js/core';
 *
 * // The upper half of a circle
 * const arc = new Arc(new Point(0, 0), 5, 0, Math.PI, CCW);
 * arc.length === 5 * Math.PI; // => true
 * arc.contains(new Point(0, 5)); // => true
 * arc.contains(new Point(0, -5)); // => false
 */
export class Arc extends Shape {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'arc' {
        return 'arc';
    }

    /** Arc center */
    declare pc: Point;
    /** Arc radius */
    declare r: number;
    /** Arc start angle in radians */
    declare startAngle: number;
    /** Arc end angle in radians */
    declare endAngle: number;
    /** Arc orientation */
    declare counterClockwise: boolean;

    /**
     * Arc may be constructed by center, radius, start and end angles and direction,
     * or by an arc-like object <code>{pc, r, startAngle, endAngle, counterClockwise}</code>
     * @param pc - arc center
     * @param r - arc radius
     * @param startAngle - start angle in radians from 0 to 2*PI
     * @param endAngle - end angle in radians from 0 to 2*PI
     * @param counterClockwise - arc direction, true - counterclockwise, false - clockwise
     */
    constructor(pc?: Point, r?: number, startAngle?: number, endAngle?: number, counterClockwise?: boolean);
    constructor(arc: Arc);
    // Constructor arguments are parsed at runtime, as in 1.x; the overloads above are the typed forms
    constructor(...args: unknown[]) {
        super();
        this.pc = new Point();
        this.r = 1;
        this.startAngle = 0;
        this.endAngle = 2 * Math.PI;
        this.counterClockwise = true;

        if (args.length === 0) return;

        if (args.length === 1 && args[0] instanceof Object && (args[0] as Arc).name === 'arc') {
            const {pc, r, startAngle, endAngle, counterClockwise} = args[0] as Arc;
            this.pc = new Point(pc.x, pc.y);
            this.r = r;
            this.startAngle = startAngle;
            this.endAngle = endAngle;
            this.counterClockwise = counterClockwise;
        } else {
            const [pc, r, startAngle, endAngle, counterClockwise] = [...args] as [
                Point | undefined,
                number | undefined,
                number | undefined,
                number | undefined,
                boolean | undefined
            ];
            // Brand read inline, as in the Segment and Line constructors (ADR 0001, section 4)
            if (pc && pc[KIND] === 'point') this.pc = pc.clone();
            else reject1xShapes(pc);
            if (r !== undefined) this.r = r;
            if (startAngle !== undefined) this.startAngle = startAngle;
            if (endAngle !== undefined) this.endAngle = endAngle;
            if (counterClockwise !== undefined) this.counterClockwise = counterClockwise;
        }

        // throw Errors.ILLEGAL_PARAMETERS; unreachable code
    }

    /**
     * Builds a new Arc of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(pc, r, startAngle, endAngle, counterClockwise)</code>.
     */
    create(pc: Point, r: number, startAngle: number, endAngle: number, counterClockwise: boolean): this {
        return new (this.constructor as ArcConstructor<this>)(pc, r, startAngle, endAngle, counterClockwise);
    }

    /**
     * Return new cloned instance of arc
     */
    clone(): this {
        return this.create(this.pc.clone(), this.r, this.startAngle, this.endAngle, this.counterClockwise);
    }

    /**
     * Get sweep angle in radians. Sweep angle is non-negative number from 0 to 2*PI
     */
    get sweep(): number {
        return sweepAngle(this);
    }

    /**
     * Get start point of arc
     */
    get start(): Point {
        const p0 = new Point(this.pc.x + this.r, this.pc.y);
        return p0.rotate(this.startAngle, this.pc);
    }

    /**
     * Get end point of arc
     */
    get end(): Point {
        const p0 = new Point(this.pc.x + this.r, this.pc.y);
        return p0.rotate(this.endAngle, this.pc);
    }

    /**
     * Get center of arc
     */
    get center(): Point {
        return this.pc.clone();
    }

    /** Start and end points of the arc */
    get vertices(): [Point, Point] {
        return [this.start.clone(), this.end.clone()];
    }

    /**
     * Get arc length
     */
    get length(): number {
        return Math.abs(this.sweep * this.r);
    }

    /**
     * Get bounding box of the arc
     */
    get box(): Box {
        const func_arcs = this.breakToFunctional();
        let box = func_arcs.reduce((acc, arc) => acc.merge(arc.start.box), new Box());
        box = box.merge(this.end.box);
        return box;
    }

    /**
     * Returns true if arc contains point, false otherwise
     * @param pt - point to test
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    contains(pt: Point, options?: ToleranceOptions): boolean {
        // first check if  point on circle (pc,r)
        if (!EQ(this.pc.distanceTo(pt, options)[0], this.r, options)) return false;

        // point on circle

        if (pt.equalTo(this.start, options)) return true;

        // not the start point: an arc to the point is short, but not a full circle
        const angle = shortArcAngle(this.startAngle, new Vector(this.pc, pt).slope, this.counterClockwise, options);
        const test_arc = new Arc(this.pc, this.r, this.startAngle, angle, this.counterClockwise);
        return LE(sweepAngle(test_arc, options) * this.r, sweepAngle(this, options) * this.r, options);
    }

    /**
     * When given point belongs to arc, return array of two arcs split by this point. If points is incident
     * to start or end point of the arc, return clone of the arc. If point does not belong to the arcs, return
     * empty array.
     * @param pt Query point
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    split(pt: Point, options?: ToleranceOptions): [this | null, this | null] {
        if (this.start.equalTo(pt, options)) return [null, this.clone()];

        if (this.end.equalTo(pt, options)) return [this.clone(), null];

        const angle = new Vector(this.pc, pt).slope;
        const {startAngle, endAngle, counterClockwise} = this;

        return [
            this.create(
                this.pc,
                this.r,
                startAngle,
                shortArcAngle(startAngle, angle, counterClockwise, options),
                counterClockwise
            ),
            this.create(
                this.pc,
                this.r,
                shortArcAngle(endAngle, angle, !counterClockwise, options),
                endAngle,
                counterClockwise
            )
        ];
    }

    /**
     * Return middle point of the arc
     */
    middle(): Point {
        const endAngle = this.counterClockwise ? this.startAngle + this.sweep / 2 : this.startAngle - this.sweep / 2;
        const arc = new Arc(this.pc, this.r, this.startAngle, endAngle, this.counterClockwise);
        return adoptOne(this, arc.end);
    }

    /**
     * Get point at given length
     * @param length - The length along the arc
     */
    pointAtLength(length: number): Point | null {
        if (length > this.length || length < 0) return null;
        if (length === 0) return adoptOne(this, this.start);
        if (length === this.length) return adoptOne(this, this.end);
        const factor = length / this.length;
        const endAngle = this.counterClockwise
            ? this.startAngle + this.sweep * factor
            : this.startAngle - this.sweep * factor;
        const arc = new Arc(this.pc, this.r, this.startAngle, endAngle, this.counterClockwise);
        return adoptOne(this, arc.end);
    }

    /**
     * Returns chord height ("sagitta") of the arc
     */
    chordHeight(): number {
        return (1.0 - Math.cos(Math.abs(this.sweep / 2.0))) * this.r;
    }

    /**
     * Returns array of intersection points between arc and other shape
     * @param shape Shape of the one of supported types <br/>
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[] {
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point':
                return adoptEach(this, this.contains(shape as Point, options) ? [shape as Point] : []);
            case 'line':
                return adoptEach(this, intersectLine2Arc(shape as Line, this, options));
            case 'ray':
                return adoptEach(this, intersectRay2Arc(shape as Ray, this, options));
            case 'circle':
                return adoptEach(this, intersectArc2Circle(this, shape as Circle, options));
            case 'segment':
                return adoptEach(this, intersectSegment2Arc(shape as Segment, this, options));
            case 'rect':
                return adoptEach(this, intersectArc2Box(this, shape as Rect, options));
            case 'arc':
                return adoptEach(this, intersectArc2Arc(this, shape as Arc, options));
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
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'point':
                return point2arc(shape as Point, this, options);
            case 'segment':
                return segment2arc(shape as Segment, this, options);
            case 'line': {
                const [distance, shortest_segment] = arc2line(this, shape as Line, options);
                return [distance, shortest_segment.reverse()];
            }
        }
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as DistanceResult;
    }

    /**
     * Calculate distance and shortest segment from arc to shape and return array [distance, shortest segment]
     * @param shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment between arc and shape (started at arc, ended at shape)]
     */
    distanceTo(shape: AnyShape | PlanarSet, options?: ToleranceOptions): DistanceResult {
        // kindOf() does not narrow its argument: each case casts to the class of its brand
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                const [dist, shortest_segment] = point2arc(shape as Point, this, options);
                return adoptDistance(this, [dist, shortest_segment.reverse()]);
            }
            case 'circle':
                return adoptDistance(this, arc2circle(this, shape as Circle, options));
            case 'line':
                return adoptDistance(this, arc2line(this, shape as Line, options));
            case 'segment': {
                const [dist, shortest_segment] = segment2arc(shape as Segment, this, options);
                return adoptDistance(this, [dist, shortest_segment.reverse()]);
            }
            case 'arc':
                return adoptDistance(this, arc2arc(this, shape as Arc, options));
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

    /**
     * Breaks arc in extreme point 0, pi/2, pi, 3*pi/2 and returns array of sub-arcs
     * @internal
     */
    breakToFunctional(): this[] {
        const func_arcs_array: this[] = [];
        const angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
        let startAngle = this.startAngle;
        let endAngle = this.endAngle;

        // check full circle before normalizing angles
        if (EQ(Math.abs(startAngle - endAngle), PIx2)) {
            endAngle = startAngle;
        }

        // normalize angles
        if (Math.abs(startAngle) > PIx2) {
            startAngle -= Math.trunc(startAngle / PIx2) * PIx2;
        }
        if (startAngle < 0) {
            startAngle += PIx2;
        }
        if (Math.abs(endAngle) > PIx2) {
            endAngle -= Math.trunc(endAngle / PIx2) * PIx2;
        }
        if (endAngle < 0) {
            endAngle += PIx2;
        }
        // 2*PI is the same direction as 0. A clockwise arc from 2*PI was compared with the crossing at 0,
        // a full turn away, and was not broken at all, so its box missed the extreme points
        if (startAngle === PIx2) startAngle = 0;
        if (endAngle === PIx2) endAngle = 0;

        // set up the loop
        let prev = startAngle;
        let next: number;
        let firstj: number;
        let d: number;
        if (this.counterClockwise) {
            firstj = Math.ceil(startAngle / (Math.PI / 2)) % 4;
            d = 1;
        } else {
            firstj = Math.floor(startAngle / (Math.PI / 2)) % 4;
            d = -1;
        }

        // loop over crossings while incremental sweep is less than sweep
        for (let i = 0, j = firstj; i < 4; i++, j = (j + d + 4) % 4) {
            next = angles[j];
            if (next === prev) {
                continue;
            }
            let incrementalSweep = this.counterClockwise ? next - startAngle : startAngle - next;
            if (incrementalSweep < 0) {
                incrementalSweep += PIx2;
            }
            if (incrementalSweep > this.sweep) {
                break;
            }
            func_arcs_array.push(this.create(this.pc, this.r, prev, next, this.counterClockwise));
            prev = next;
        }

        // return the original arc for no crossings
        if (func_arcs_array.length === 0) {
            func_arcs_array.push(this);
            return func_arcs_array;
        }

        // add the last arc
        next = endAngle;
        if (prev !== next) {
            func_arcs_array.push(this.create(this.pc, this.r, prev, next, this.counterClockwise));
        }

        return func_arcs_array;
    }

    /**
     * Return tangent unit vector in the start point in the direction from start to end
     */
    tangentInStart(): Vector {
        const vec = new Vector(this.pc, this.start);
        const angle = this.counterClockwise ? Math.PI / 2 : -Math.PI / 2;
        return adoptOne(this, vec.rotate(angle).normalize());
    }

    /**
     * Return tangent unit vector in the end point in the direction from end to start
     */
    tangentInEnd(): Vector {
        const vec = new Vector(this.pc, this.end);
        const angle = this.counterClockwise ? -Math.PI / 2 : Math.PI / 2;
        return adoptOne(this, vec.rotate(angle).normalize());
    }

    /**
     * Returns new arc with swapped start and end angles and reversed direction
     */
    reverse(): this {
        return this.create(this.pc, this.r, this.endAngle, this.startAngle, !this.counterClockwise);
    }

    /**
     * Return new arc transformed using affine transformation matrix <br/>
     * @param matrix - affine transformation matrix
     * @throws {Error} OPERATION_IS_NOT_SUPPORTED if the matrix turns circles into ellipses (uneven scale or skew)
     */
    transform(matrix: Matrix = new Matrix()): this {
        uniformScale(matrix); // throws if the result is not an arc
        const newStart = this.start.transform(matrix);
        const newEnd = this.end.transform(matrix);
        const newCenter = this.pc.transform(matrix);
        let newDirection = this.counterClockwise;
        if (matrix.a * matrix.d - matrix.b * matrix.c < 0) {
            newDirection = !newDirection;
        }
        const {sweep} = this;
        if (EQ_0(sweep) && !newStart.equalTo(newEnd)) {
            // Short arc of a large radius: arcSE() would take ends with nearly the same angle for a full circle
            const radius = new Vector(newCenter, newStart);
            const startAngle = radius.slope;
            const endAngle = newDirection ? startAngle + sweep : startAngle - sweep;
            return this.create(newCenter, radius.length, startAngle, endAngle, newDirection);
        }
        return arcSE(this, newCenter, newStart, newEnd, newDirection);
    }

    /**
     * Returns new arc by center, start point, end point and direction.
     * Called on a subclass (<code>MyArc.arcSE(...)</code>) it returns that subclass, built by its
     * <code>create()</code>; called detached from a class it returns an Arc.
     * @param center - arc center
     * @param start - start point
     * @param end - end point
     * @param counterClockwise - arc direction
     */
    static arcSE<T extends Arc = Arc>(
        this: {prototype: T} | void,
        center: Point,
        start: Point,
        end: Point,
        counterClockwise: boolean
    ): T {
        const owner = typeof this === 'function' ? (this as {prototype: T}).prototype : (Arc.prototype as T);
        return arcSE(owner, center, start, end, counterClockwise);
    }

    /** @internal */
    definiteIntegral(ymin = 0): number {
        const f_arcs = this.breakToFunctional();
        const area = f_arcs.reduce((acc, arc) => acc + arc.circularSegmentDefiniteIntegral(ymin), 0.0);
        return area;
    }

    /** @internal */
    circularSegmentDefiniteIntegral(ymin: number): number {
        const segment = new Segment(this.start, this.end);
        const areaTrapez = segment.definiteIntegral(ymin);
        // can't be full circle after breakToFunctional, consider zero-arc
        const areaCircularSegment = EQ(this.sweep, PIx2) ? 0 : this.circularSegmentArea();
        return this.counterClockwise ? areaTrapez - areaCircularSegment : areaTrapez + areaCircularSegment;
    }

    /** @internal */
    circularSegmentArea(): number {
        return 0.5 * this.r * this.r * (this.sweep - Math.sin(this.sweep));
    }

    /**
     * Sort given array of points from arc start to end in the direction of the arc,
     * assuming all points lay on the arc
     * @param pts array of points
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns new array sorted
     */
    sortPoints(pts: Point[], options?: ToleranceOptions): Point[] {
        // angle passed from the start of the arc to the point, from 0 to 2*PI
        const angle = (pt: Point): number => {
            // rounding may put the start point just before the start, almost a full turn away
            if (this.start.equalTo(pt, options)) return 0;
            const diff = new Vector(this.pc, pt).slope - this.startAngle;
            return (((this.counterClockwise ? diff : -diff) % PIx2) + PIx2) % PIx2;
        };
        return pts.slice().sort((pt1, pt2) => angle(pt1) - angle(pt2));
    }

    /** Name of the type, <code>"arc"</code> */
    get name(): 'arc' {
        return 'arc';
    }

    /**
     * Return string to draw arc in svg
     * @param attrs - an object with attributes of svg path element
     */
    svg(attrs: SVGAttributes = {}): string {
        const largeArcFlag = this.sweep <= Math.PI ? '0' : '1';
        const sweepFlag = this.counterClockwise ? '1' : '0';

        if (EQ(this.sweep, 2 * Math.PI)) {
            const circle = new Circle(this.pc, this.r);
            return circle.svg(attrs);
        } else {
            return `\n<path d="M${this.start.x},${this.start.y}
                             A${this.r},${this.r} 0 ${largeArcFlag},${sweepFlag} ${this.end.x},${this.end.y}"
                    ${convertToString({fill: 'none', ...attrs})} />`;
        }
    }
}

/**
 * Sweep angle of an arc. An arc is a full circle when its angles differ from 2*PI by less than the
 * tolerance; Arc.contains() asks for it with the tolerance of the call
 */
function sweepAngle(arc: Arc, options?: ToleranceOptions): number {
    let startAngle = arc.startAngle;
    let endAngle = arc.endAngle;

    // check full circle
    if (EQ(Math.abs(startAngle - endAngle), PIx2, options)) {
        return PIx2;
    }

    // normalize angles
    if (Math.abs(startAngle) > PIx2) {
        startAngle -= Math.trunc(startAngle / PIx2) * PIx2;
    }
    if (startAngle < 0) {
        startAngle += PIx2;
    }
    if (Math.abs(endAngle) > PIx2) {
        endAngle -= Math.trunc(endAngle / PIx2) * PIx2;
    }
    if (endAngle < 0) {
        endAngle += PIx2;
    }

    // calculate sweep
    let sweep = arc.counterClockwise ? endAngle - startAngle : startAngle - endAngle;
    if (sweep < 0) {
        sweep += PIx2;
    }
    return sweep;
}

/** Constructor of an Arc subclass, as create() calls it */
type ArcConstructor<T> = new (
    pc: Point,
    r: number,
    startAngle: number,
    endAngle: number,
    counterClockwise: boolean
) => T;

/**
 * End angle of an arc from <code>startAngle</code>, when its ends are known to be different points.
 * An arc whose angles differ by a full turn up to the tolerance is a full circle, see {@link Arc#sweep}. If the arc
 * is in fact short, its end angle is moved by a full turn, next to the start angle. Other angles are not changed.
 * A call with a smaller tolerance still uses the library one here, because Arc#sweep of the result will.
 * @ignore
 */
function shortArcAngle(
    startAngle: number,
    endAngle: number,
    counterClockwise: boolean,
    options?: ToleranceOptions
): number {
    const turn = counterClockwise ? endAngle - startAngle : startAngle - endAngle;
    if (!(Math.abs(Math.abs(turn) - PIx2) < searchMargin(options))) return endAngle;
    // a little more than a full turn forward, or a little less than a full turn backward
    const isShort = turn > PIx2 || (turn < 0 && turn > -PIx2);
    return isShort ? endAngle - Math.sign(endAngle - startAngle) * PIx2 : endAngle;
}

/** Arc as arcSE() sees it: create() returns the type of the owner */
interface ArcFactory<T> {
    create(pc: Point, r: number, startAngle: number, endAngle: number, counterClockwise: boolean): T;
}

/**
 * Arc by center, start point, end point and direction, built by <code>owner.create()</code>
 * so that Arc.transform() returns the receiver's class and Arc.arcSE() returns an Arc.
 * @param owner - arc (or Arc.prototype) whose create() builds the result
 * @ignore
 */
function arcSE<T extends Arc>(owner: T, center: Point, start: Point, end: Point, counterClockwise: boolean): T {
    const startAngle = new Vector(center, start).slope;
    let endAngle = new Vector(center, end).slope;
    if (EQ(startAngle, endAngle)) {
        // Full circle. Its direction matters: a round hole of a polygon is a clockwise circle
        endAngle += PIx2;
    }
    const r = new Vector(center, start).length;

    return (owner as unknown as ArcFactory<T>).create(center, r, startAngle, endAngle, counterClockwise);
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
