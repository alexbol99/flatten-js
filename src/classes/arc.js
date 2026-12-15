/**
 * Created by Alex Bol on 3/10/2017.
 */

'use strict';
import {convertToString} from '../utils/attributes';
import {Shape} from './shape';
import {Point} from './point';
import {Vector} from './vector';
import {Segment} from './segment';
import {Box} from './box';
import {Circle} from './circle';
import {Matrix} from './matrix';
import {PIx2} from '../utils/constants';
import {KIND, kindOf, isPoint} from '../utils/kind';
import {EQ, LE} from '../utils/utils';
import {Errors} from '../utils/errors';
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

/**
 * Class representing a circular arc
 * @type {Arc}
 */
export class Arc extends Shape {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'arc';
    }

    /**
     *
     * @param {Point} pc - arc center
     * @param {number} r - arc radius
     * @param {number} startAngle - start angle in radians from 0 to 2*PI
     * @param {number} endAngle - end angle in radians from 0 to 2*PI
     * @param {boolean} counterClockwise - arc direction, true - clockwise, false - counterclockwise
     */
    constructor(...args) {
        super();
        /**
         * Arc center
         * @type {Point}
         */
        this.pc = new Point();
        /**
         * Arc radius
         * @type {number}
         */
        this.r = 1;
        /**
         * Arc start angle in radians
         * @type {number}
         */
        this.startAngle = 0;
        /**
         * Arc end angle in radians
         * @type {number}
         */
        this.endAngle = 2 * Math.PI;
        /**
         * Arc orientation
         * @type {boolean}
         */
        this.counterClockwise = true;

        if (args.length === 0) return;

        if (args.length === 1 && args[0] instanceof Object && args[0].name === 'arc') {
            let {pc, r, startAngle, endAngle, counterClockwise} = args[0];
            this.pc = new Point(pc.x, pc.y);
            this.r = r;
            this.startAngle = startAngle;
            this.endAngle = endAngle;
            this.counterClockwise = counterClockwise;
        } else {
            let [pc, r, startAngle, endAngle, counterClockwise] = [...args];
            // Brand read inline, as in the Segment and Line constructors (ADR 0001, section 4)
            if (pc && pc[KIND] === 'point') this.pc = pc.clone();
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
     * @protected
     * @returns {Arc}
     */
    create(pc, r, startAngle, endAngle, counterClockwise) {
        return new this.constructor(pc, r, startAngle, endAngle, counterClockwise);
    }

    /**
     * Return new cloned instance of arc
     * @returns {Arc}
     */
    clone() {
        return this.create(this.pc.clone(), this.r, this.startAngle, this.endAngle, this.counterClockwise);
    }

    /**
     * Get sweep angle in radians. Sweep angle is non-negative number from 0 to 2*PI
     * @returns {number}
     */
    get sweep() {
        let startAngle = this.startAngle;
        let endAngle = this.endAngle;

        // check full circle
        if (EQ(Math.abs(startAngle - endAngle), PIx2)) {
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
        let sweep = this.counterClockwise ? endAngle - startAngle : startAngle - endAngle;
        if (sweep < 0) {
            sweep += PIx2;
        }
        return sweep;
    }

    /**
     * Get start point of arc
     * @returns {Point}
     */
    get start() {
        let p0 = new Point(this.pc.x + this.r, this.pc.y);
        return p0.rotate(this.startAngle, this.pc);
    }

    /**
     * Get end point of arc
     * @returns {Point}
     */
    get end() {
        let p0 = new Point(this.pc.x + this.r, this.pc.y);
        return p0.rotate(this.endAngle, this.pc);
    }

    /**
     * Get center of arc
     * @returns {Point}
     */
    get center() {
        return this.pc.clone();
    }

    get vertices() {
        return [this.start.clone(), this.end.clone()];
    }

    /**
     * Get arc length
     * @returns {number}
     */
    get length() {
        return Math.abs(this.sweep * this.r);
    }

    /**
     * Get bounding box of the arc
     * @returns {Box}
     */
    get box() {
        let func_arcs = this.breakToFunctional();
        let box = func_arcs.reduce((acc, arc) => acc.merge(arc.start.box), new Box());
        box = box.merge(this.end.box);
        return box;
    }

    /**
     * Returns true if arc contains point, false otherwise
     * @param {Point} pt - point to test
     * @returns {boolean}
     */
    contains(pt) {
        // first check if  point on circle (pc,r)
        if (!EQ(this.pc.distanceTo(pt)[0], this.r)) return false;

        // point on circle

        if (pt.equalTo(this.start)) return true;

        let angle = new Vector(this.pc, pt).slope;
        let test_arc = new Arc(this.pc, this.r, this.startAngle, angle, this.counterClockwise);
        return LE(test_arc.length, this.length);
    }

    /**
     * When given point belongs to arc, return array of two arcs split by this point. If points is incident
     * to start or end point of the arc, return clone of the arc. If point does not belong to the arcs, return
     * empty array.
     * @param {Point} pt Query point
     * @returns {Arc[]}
     */
    split(pt) {
        if (this.start.equalTo(pt)) return [null, this.clone()];

        if (this.end.equalTo(pt)) return [this.clone(), null];

        let angle = new Vector(this.pc, pt).slope;

        return [
            this.create(this.pc, this.r, this.startAngle, angle, this.counterClockwise),
            this.create(this.pc, this.r, angle, this.endAngle, this.counterClockwise)
        ];
    }

    /**
     * Return middle point of the arc
     * @returns {Point}
     */
    middle() {
        let endAngle = this.counterClockwise ? this.startAngle + this.sweep / 2 : this.startAngle - this.sweep / 2;
        let arc = new Arc(this.pc, this.r, this.startAngle, endAngle, this.counterClockwise);
        return adoptOne(this, arc.end);
    }

    /**
     * Get point at given length
     * @param {number} length - The length along the arc
     * @returns {Point}
     */
    pointAtLength(length) {
        if (length > this.length || length < 0) return null;
        if (length === 0) return adoptOne(this, this.start);
        if (length === this.length) return adoptOne(this, this.end);
        let factor = length / this.length;
        let endAngle = this.counterClockwise
            ? this.startAngle + this.sweep * factor
            : this.startAngle - this.sweep * factor;
        let arc = new Arc(this.pc, this.r, this.startAngle, endAngle, this.counterClockwise);
        return adoptOne(this, arc.end);
    }

    /**
     * Returns chord height ("sagitta") of the arc
     * @returns {number}
     */
    chordHeight() {
        return (1.0 - Math.cos(Math.abs(this.sweep / 2.0))) * this.r;
    }

    /**
     * Returns array of intersection points between arc and other shape
     * @param {Shape} shape Shape of the one of supported types <br/>
     * @returns {Point[]}
     */
    intersect(shape) {
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point':
                return adoptEach(this, this.contains(shape) ? [shape] : []);
            case 'line':
                return adoptEach(this, intersectLine2Arc(shape, this));
            case 'ray':
                return adoptEach(this, intersectRay2Arc(shape, this));
            case 'circle':
                return adoptEach(this, intersectArc2Circle(this, shape));
            case 'segment':
                return adoptEach(this, intersectSegment2Arc(shape, this));
            case 'rect':
                return adoptEach(this, intersectArc2Box(this, shape));
            case 'arc':
                return adoptEach(this, intersectArc2Arc(this, shape));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'polygon':
            case 'multiline':
                return adoptEach(this, shape.intersect(this));
        }
    }

    /**
     * Distance from a lower-ranked shape (Point, Segment, Line) to this shape, oriented from that shape:
     * the same result as <code>shape.distanceTo(this)</code> in 1.x. Lets the lower-ranked classes answer
     * <code>distanceTo()</code> by calling back, without importing this class (ADR 0001, section 3).
     * @param {Point|Segment|Line} shape
     * @returns {Array} [distance, shortest segment from the shape to this shape]
     * @protected
     * @ignore
     */
    distanceFrom(shape) {
        switch (kindOf(shape)) {
            case 'point':
                return point2arc(shape, this);
            case 'segment':
                return segment2arc(shape, this);
            case 'line': {
                let [distance, shortest_segment] = arc2line(this, shape);
                return [distance, shortest_segment.reverse()];
            }
        }
    }

    /**
     * Calculate distance and shortest segment from arc to shape and return array [distance, shortest segment]
     * @param {Shape} shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @returns {number} distance from arc to shape
     * @returns {Segment} shortest segment between arc and shape (started at arc, ended at shape)

     */
    distanceTo(shape) {
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                let [dist, shortest_segment] = point2arc(shape, this);
                return adoptDistance(this, [dist, shortest_segment.reverse()]);
            }
            case 'circle':
                return adoptDistance(this, arc2circle(this, shape));
            case 'line': {
                // Destructured as in 1.x: arc2line can return undefined (an arc whose nearest circle point
                // to the line lies outside the arc), and 1.x then throws a TypeError here
                let [dist, shortest_segment] = arc2line(this, shape);
                return adoptDistance(this, [dist, shortest_segment]);
            }
            case 'segment': {
                let [dist, shortest_segment] = segment2arc(shape, this);
                return adoptDistance(this, [dist, shortest_segment.reverse()]);
            }
            case 'arc':
                return adoptDistance(this, arc2arc(this, shape));
            case 'planarset':
                return adoptDistance(this, shape2planarSet(this, shape));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'rect':
            case 'polygon':
            case 'multiline':
                return adoptDistance(this, shape.distanceFrom(this));
        }
    }

    /**
     * Breaks arc in extreme point 0, pi/2, pi, 3*pi/2 and returns array of sub-arcs
     * @returns {Arc[]}
     */
    breakToFunctional() {
        let func_arcs_array = [];
        let angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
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

        // set up the loop
        let prev = startAngle;
        let next;
        let firstj;
        let d;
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
     * @returns {Vector}
     */
    tangentInStart() {
        let vec = new Vector(this.pc, this.start);
        let angle = this.counterClockwise ? Math.PI / 2 : -Math.PI / 2;
        return adoptOne(this, vec.rotate(angle).normalize());
    }

    /**
     * Return tangent unit vector in the end point in the direction from end to start
     * @returns {Vector}
     */
    tangentInEnd() {
        let vec = new Vector(this.pc, this.end);
        let angle = this.counterClockwise ? -Math.PI / 2 : Math.PI / 2;
        return adoptOne(this, vec.rotate(angle).normalize());
    }

    /**
     * Returns new arc with swapped start and end angles and reversed direction
     * @returns {Arc}
     */
    reverse() {
        return this.create(this.pc, this.r, this.endAngle, this.startAngle, !this.counterClockwise);
    }

    /**
     * Return new arc transformed using affine transformation matrix <br/>
     * @param {Matrix} matrix - affine transformation matrix
     * @returns {Arc}
     */
    transform(matrix = new Matrix()) {
        let newStart = this.start.transform(matrix);
        let newEnd = this.end.transform(matrix);
        let newCenter = this.pc.transform(matrix);
        let newDirection = this.counterClockwise;
        if (matrix.a * matrix.d < 0) {
            newDirection = !newDirection;
        }
        return arcSE(this, newCenter, newStart, newEnd, newDirection);
    }

    /**
     * Returns new arc by center, start point, end point and direction.
     * Called on a subclass (<code>MyArc.arcSE(...)</code>) it returns that subclass, built by its
     * <code>create()</code>; called detached from a class it returns an Arc.
     * @param {Point} center - arc center
     * @param {Point} start - start point
     * @param {Point} end - end point
     * @param {boolean} counterClockwise - arc direction
     * @returns {Arc}
     */
    static arcSE(center, start, end, counterClockwise) {
        const owner = typeof this === 'function' ? this.prototype : Arc.prototype;
        return arcSE(owner, center, start, end, counterClockwise);
    }

    definiteIntegral(ymin = 0) {
        let f_arcs = this.breakToFunctional();
        let area = f_arcs.reduce((acc, arc) => acc + arc.circularSegmentDefiniteIntegral(ymin), 0.0);
        return area;
    }

    circularSegmentDefiniteIntegral(ymin) {
        let segment = new Segment(this.start, this.end);
        let areaTrapez = segment.definiteIntegral(ymin);
        // can't be full circle after breakToFunctional, consider zero-arc
        let areaCircularSegment = EQ(this.sweep, PIx2) ? 0 : this.circularSegmentArea();
        return this.counterClockwise ? areaTrapez - areaCircularSegment : areaTrapez + areaCircularSegment;
    }

    circularSegmentArea() {
        return 0.5 * this.r * this.r * (this.sweep - Math.sin(this.sweep));
    }

    /**
     * Sort given array of points from arc start to end, assuming all points lay on the arc
     * @param {Point[]} pts array of points
     * @returns {Point[]} new array sorted
     */
    sortPoints(pts) {
        return pts.slice().sort((pt1, pt2) => {
            let slope1 = new Vector(this.pc, pt1).slope;
            let slope2 = new Vector(this.pc, pt2).slope;
            if (slope1 < slope2) {
                return -1;
            }
            if (slope1 > slope2) {
                return 1;
            }
            return 0;
        });
    }

    get name() {
        return 'arc';
    }

    /**
     * Return string to draw arc in svg
     * @param {Object} attrs - an object with attributes of svg path element
     * @returns {string}
     */
    svg(attrs = {}) {
        let largeArcFlag = this.sweep <= Math.PI ? '0' : '1';
        let sweepFlag = this.counterClockwise ? '1' : '0';

        if (EQ(this.sweep, 2 * Math.PI)) {
            let circle = new Circle(this.pc, this.r);
            return circle.svg(attrs);
        } else {
            return `\n<path d="M${this.start.x},${this.start.y}
                             A${this.r},${this.r} 0 ${largeArcFlag},${sweepFlag} ${this.end.x},${this.end.y}"
                    ${convertToString({fill: 'none', ...attrs})} />`;
        }
    }
}

/**
 * Arc by center, start point, end point and direction, built by <code>owner.create()</code>
 * so that Arc.transform() returns the receiver's class and Arc.arcSE() returns an Arc.
 * @param {Arc} owner - arc (or Arc.prototype) whose create() builds the result
 * @returns {Arc}
 * @ignore
 */
function arcSE(owner, center, start, end, counterClockwise) {
    let startAngle = new Vector(center, start).slope;
    let endAngle = new Vector(center, end).slope;
    if (EQ(startAngle, endAngle)) {
        endAngle += 2 * Math.PI;
        counterClockwise = true;
    }
    let r = new Vector(center, start).length;

    return owner.create(center, r, startAngle, endAngle, counterClockwise);
}

// adopt() helpers (P3.8): pass results of another class through the receiver's adopt() hook.
// Arrays and [distance, segment] results are new objects built for this call, so they are updated
// in place. An owner without adopt() (a method borrowed with call(), as the compat Box does) keeps
// them unchanged. Each class module has its own copy on purpose: one shared helper sees every
// class at the same property read, which turned megamorphic and slowed distanceTo() and boolean
// operations by about 6% in mixed workloads.
function adoptDistance(owner, result) {
    if (result != null && result[1] != null && owner.adopt !== undefined) {
        result[1] = owner.adopt(result[1]);
    }
    return result;
}

function adoptEach(owner, list) {
    if (list != null && owner.adopt !== undefined) {
        for (let i = 0; i < list.length; i++) {
            const shape = list[i];
            if (shape != null) list[i] = owner.adopt(shape);
        }
    }
    return list;
}

function adoptOne(owner, shape) {
    return shape == null || owner.adopt === undefined ? shape : owner.adopt(shape);
}
