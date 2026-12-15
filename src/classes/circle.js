/**
 * Created by Alex Bol on 3/6/2017.
 */

'use strict';

import {convertToString} from '../utils/attributes';
import {Shape} from './shape';
import {Point} from './point';
import {Box} from './box';
import {Arc} from './arc';
import {Matrix} from './matrix';
import {Errors} from '../utils/errors';
import {KIND, kindOf, isArc, isCircle, isLine, isPoint, isSegment} from '../utils/kind';
import {LE} from '../utils/utils';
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

/**
 * Class representing a circle
 * @type {Circle}
 */
export class Circle extends Shape {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'circle';
    }

    /**
     * Class private property
     * @type {string}
     */

    /**
     *
     * @param {Point} pc - circle center point
     * @param {number} r - circle radius
     */
    constructor(...args) {
        super();
        /**
         * Circle center
         * @type {Point}
         */
        this.pc = new Point();
        /**
         * Circle radius
         * @type {number}
         */
        this.r = 1;

        if (args.length === 1 && args[0] instanceof Object && args[0].name === 'circle') {
            let {pc, r} = args[0];
            this.pc = new Point(pc);
            this.r = r;
        } else {
            let [pc, r] = [...args];
            // Brand read inline, as in the Segment and Line constructors (ADR 0001, section 4)
            if (pc && pc[KIND] === 'point') this.pc = pc.clone();
            if (r !== undefined) this.r = r;
        }
        // throw Errors.ILLEGAL_PARAMETERS;    unreachable code
    }

    /**
     * Builds a new Circle of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(pc, r)</code>.
     * @protected
     * @returns {Circle}
     */
    create(pc, r) {
        return new this.constructor(pc, r);
    }

    /**
     * Return new cloned instance of circle
     * @returns {Circle}
     */
    clone() {
        return this.create(this.pc.clone(), this.r);
    }

    /**
     * Circle center
     * @returns {Point}
     */
    get center() {
        return this.pc;
    }

    /**
     * Circle bounding box
     * @returns {Box}
     */
    get box() {
        return new Box(this.pc.x - this.r, this.pc.y - this.r, this.pc.x + this.r, this.pc.y + this.r);
    }

    /**
     * Return true if circle contains shape: no point of shape lies outside of the circle
     * @param {Shape} shape - test shape
     * @returns {boolean}
     */
    contains(shape) {
        if (isPoint(shape)) {
            return LE(shape.distanceTo(this.center)[0], this.r);
        }

        if (isSegment(shape)) {
            return (
                LE(shape.start.distanceTo(this.center)[0], this.r) && LE(shape.end.distanceTo(this.center)[0], this.r)
            );
        }

        if (isArc(shape)) {
            return (
                this.intersect(shape).length === 0 &&
                LE(shape.start.distanceTo(this.center)[0], this.r) &&
                LE(shape.end.distanceTo(this.center)[0], this.r)
            );
        }

        if (isCircle(shape)) {
            return (
                this.intersect(shape).length === 0 &&
                LE(shape.r, this.r) &&
                LE(shape.center.distanceTo(this.center)[0], this.r)
            );
        }

        /* TODO: box, polygon */
    }

    /**
     * Transform circle to closed arc
     * @param {boolean} counterclockwise
     * @returns {Arc}
     */
    toArc(counterclockwise = true) {
        return adoptOne(this, new Arc(this.center, this.r, Math.PI, -Math.PI, counterclockwise));
    }

    /**
     * Method scale is supported only for uniform scaling of the circle with (0,0) center
     * @param {number} sx
     * @param {number} sy
     * @returns {Circle}
     */
    scale(sx, sy) {
        if (sx !== sy) throw Errors.OPERATION_IS_NOT_SUPPORTED;
        if (!(this.pc.x === 0.0 && this.pc.y === 0.0)) throw Errors.OPERATION_IS_NOT_SUPPORTED;
        return this.create(this.pc, this.r * sx);
    }

    /**
     * Return new circle transformed using affine transformation matrix
     * @param {Matrix} matrix - affine transformation matrix
     * @returns {Circle}
     */
    transform(matrix = new Matrix()) {
        return this.create(this.pc.transform(matrix), this.r);
    }

    /**
     * Returns array of intersection points between circle and other shape
     * @param {Shape} shape Shape of the one of supported types
     * @returns {Point[]}
     */
    intersect(shape) {
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point':
                return adoptEach(this, this.contains(shape) ? [shape] : []);
            case 'line':
                return adoptEach(this, intersectLine2Circle(shape, this));
            case 'ray':
                return adoptEach(this, intersectRay2Circle(shape, this));
            case 'segment':
                return adoptEach(this, intersectSegment2Circle(shape, this));
            case 'circle':
                return adoptEach(this, intersectCircle2Circle(shape, this));
            case 'rect':
                return adoptEach(this, intersectCircle2Box(this, shape));
            case 'arc':
                return adoptEach(this, intersectArc2Circle(shape, this));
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
        if (isPoint(shape)) {
            return point2circle(shape, this);
        }
        if (isSegment(shape)) {
            return segment2circle(shape, this);
        }
        if (isLine(shape)) {
            let [distance, shortest_segment] = circle2line(this, shape);
            return [distance, shortest_segment.reverse()];
        }
    }

    /**
     * Calculate distance and shortest segment from circle to shape and return array [distance, shortest segment]
     * @param {Shape} shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @returns {number} distance from circle to shape
     * @returns {Segment} shortest segment between circle and shape (started at circle, ended at shape)

     */
    distanceTo(shape) {
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                let [distance, shortest_segment] = point2circle(shape, this);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            case 'circle':
                return adoptDistance(this, circle2circle(this, shape));
            case 'line':
                return adoptDistance(this, circle2line(this, shape));
            case 'segment': {
                let [distance, shortest_segment] = segment2circle(shape, this);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            case 'arc': {
                let [distance, shortest_segment] = arc2circle(shape, this);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            case 'planarset':
                return adoptDistance(this, shape2planarSet(this, shape));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'rect':
            case 'polygon':
            case 'multiline':
                return adoptDistance(this, shape.distanceFrom(this));
        }
    }

    get name() {
        return 'circle';
    }

    /**
     * Return string to draw circle in svg
     * @param {Object} attrs - an object with attributes of svg circle element
     * @returns {string}
     */
    svg(attrs = {}) {
        return `\n<circle cx="${this.pc.x}" cy="${this.pc.y}" r="${this.r}"
                ${convertToString({fill: 'none', ...attrs})} />`;
    }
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
