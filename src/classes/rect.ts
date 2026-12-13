'use strict';

import {convertToString} from '../utils/attributes';
import {Shape} from './shape';
import {Point} from './point';
import {Segment} from './segment';
import {Box} from './box';
import {Matrix} from './matrix';
import {Polygon} from './polygon';
import {Errors} from '../utils/errors';
import {KIND, kindOf, isArc, isBox, isCircle, isLine, isPoint, isRect, isSegment} from '../utils/kind';
import {LT} from '../utils/utils';
import {point2segment} from '../algorithms/distance_linear';
import {
    boxToSegments,
    intersectBox2Box,
    intersectLine2Box,
    intersectRay2Box,
    intersectSegment2Box
} from '../algorithms/intersection_linear';
import {intersectArc2Box, intersectCircle2Box} from '../algorithms/intersection_curves';

const inRange = (v, min, max) => v >= min && v <= max;

/**
 * Class Rect represents an axis-aligned rectangle shape, given by its corner <code>(x, y)</code>,
 * <code>width</code> and <code>height</code>. <br/>
 * It replaces the 1.x use of {@link Box} as a shape: Box is now only a bounding box.
 * <code>translate</code> and <code>scale</code> return a Rect; <code>rotate</code> and <code>transform</code>
 * may turn the rectangle, so they return a {@link Polygon}.
 * @type {Rect}
 */
export class Rect extends Shape {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'rect';
    }

    /**
     * Rect may be constructed by
     * - nothing: a rectangle of zero size at the origin
     * - x, y, width, height
     * - an object with <code>x, y, width, height</code>, like the result of <code>toJSON()</code>
     * - a box (an object with <code>xmin, ymin, xmax, ymax</code>, such as <code>shape.box</code>)
     * @param {...*} args
     */
    constructor(...args) {
        super();
        /**
         * x coordinate of the corner
         * @type {number}
         */
        this.x = 0;
        /**
         * y coordinate of the corner
         * @type {number}
         */
        this.y = 0;
        /**
         * Width along the x axis
         * @type {number}
         */
        this.width = 0;
        /**
         * Height along the y axis
         * @type {number}
         */
        this.height = 0;

        if (args.length === 0) {
            return;
        }

        if (args.length === 4 && args.every(arg => typeof arg === 'number')) {
            [this.x, this.y, this.width, this.height] = args;
            return;
        }

        if (args.length === 1 && args[0] instanceof Object) {
            const {x, y, width, height, xmin, ymin, xmax, ymax} = args[0];
            if ([x, y, width, height].every(v => typeof v === 'number')) {
                this.x = x;
                this.y = y;
                this.width = width;
                this.height = height;
                return;
            }
            if ([xmin, ymin, xmax, ymax].every(v => typeof v === 'number')) {
                this.x = xmin;
                this.y = ymin;
                this.width = xmax - xmin;
                this.height = ymax - ymin;
                return;
            }
        }

        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Minimal x coordinate
     * @returns {number}
     */
    get xmin() {
        return this.width < 0 ? this.x + this.width : this.x;
    }

    /**
     * Minimal y coordinate
     * @returns {number}
     */
    get ymin() {
        return this.height < 0 ? this.y + this.height : this.y;
    }

    /**
     * Maximal x coordinate
     * @returns {number}
     */
    get xmax() {
        return this.width < 0 ? this.x : this.x + this.width;
    }

    /**
     * Maximal y coordinate
     * @returns {number}
     */
    get ymax() {
        return this.height < 0 ? this.y : this.y + this.height;
    }

    /**
     * Builds a new Rect of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(x, y, width, height)</code>.
     * @protected
     * @returns {Rect}
     */
    create(x, y, width, height) {
        return new this.constructor(x, y, width, height);
    }

    /**
     * Return new cloned instance of rectangle
     * @returns {Rect}
     */
    clone() {
        return this.create(this.x, this.y, this.width, this.height);
    }

    /**
     * Center of the rectangle
     * @returns {Point}
     */
    get center() {
        return new Point((this.xmin + this.xmax) / 2, (this.ymin + this.ymax) / 2);
    }

    /**
     * Bounding box of the rectangle
     * @returns {Box}
     */
    get box() {
        return new Box(this.xmin, this.ymin, this.xmax, this.ymax);
    }

    /**
     * Corners of the rectangle, counterclockwise from the lower left one
     * @returns {Point[]}
     */
    toPoints() {
        return adoptEach(this, [
            new Point(this.xmin, this.ymin),
            new Point(this.xmax, this.ymin),
            new Point(this.xmax, this.ymax),
            new Point(this.xmin, this.ymax)
        ]);
    }

    /**
     * Sides of the rectangle, counterclockwise from the lower left corner
     * @returns {Segment[]}
     */
    toSegments() {
        return adoptEach(this, boxToSegments(this));
    }

    /**
     * Return true if rectangle contains shape: no point of shape lies outside the rectangle
     * @param {AnyShape|Box} shape - test shape
     * @returns {boolean}
     */
    contains(shape) {
        if (isPoint(shape)) {
            return shape.x >= this.xmin && shape.x <= this.xmax && shape.y >= this.ymin && shape.y <= this.ymax;
        }

        if (isSegment(shape)) {
            return shape.vertices.every(vertex => this.contains(vertex));
        }

        if (isRect(shape) || isBox(shape)) {
            // Every corner of the other rectangle lies inside this one
            return (
                inRange(shape.xmin, this.xmin, this.xmax) &&
                inRange(shape.xmax, this.xmin, this.xmax) &&
                inRange(shape.ymin, this.ymin, this.ymax) &&
                inRange(shape.ymax, this.ymin, this.ymax)
            );
        }

        if (isCircle(shape)) {
            return this.contains(shape.box);
        }

        if (isArc(shape)) {
            return (
                shape.vertices.every(vertex => this.contains(vertex)) &&
                this.toSegments().every(segment => shape.intersect(segment).length === 0)
            );
        }

        switch (kindOf(shape)) {
            case 'line':
            case 'ray':
                return false;
            case 'multiline':
                return shape.toShapes().every(shape => this.contains(shape));
            case 'polygon':
                return this.contains(shape.box);
        }
    }

    /**
     * Returns array of intersection points between the boundary of the rectangle and other shape
     * @param {Shape} shape - Shape of the one of supported types
     * @returns {Point[]}
     */
    intersect(shape) {
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point':
                return adoptEach(this, this.contains(shape) ? [shape] : []);
            case 'segment':
                return adoptEach(this, intersectSegment2Box(shape, this));
            case 'line':
                return adoptEach(this, intersectLine2Box(shape, this));
            case 'ray':
                return adoptEach(this, intersectRay2Box(shape, this));
            case 'circle':
                return adoptEach(this, intersectCircle2Box(shape, this));
            case 'arc':
                return adoptEach(this, intersectArc2Box(shape, this));
            case 'rect':
                return adoptEach(this, intersectBox2Box(this, shape));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'polygon':
            case 'multiline':
                return adoptEach(this, shape.intersect(this));
        }
    }

    /**
     * Distance from a lower-ranked shape (Point, Segment, Line, Circle, Arc) to this shape, oriented from that shape.
     * Same result as 1.x <code>shape.distanceTo(box)</code>, which measured the distance to <code>new Polygon(box)</code>:
     * the nearest of the four sides, in the order of <code>toSegments()</code>.
     * @param {Point|Segment|Line|Circle|Arc} shape
     * @returns {Array} [distance, shortest segment from the shape to this shape]
     * @protected
     * @ignore
     */
    distanceFrom(shape) {
        const point = isPoint(shape);
        if (!point && !isSegment(shape) && !isLine(shape) && !isCircle(shape) && !isArc(shape)) {
            return undefined;
        }
        let min_dist_and_segment = [Number.POSITIVE_INFINITY, new Segment()];
        for (const side of this.toSegments()) {
            const [dist, shortest_segment] = point ? point2segment(shape, side) : shape.distanceTo(side);
            if (LT(dist, min_dist_and_segment[0])) {
                min_dist_and_segment = [dist, shortest_segment];
            }
        }
        return min_dist_and_segment;
    }

    /**
     * Calculate distance and shortest segment from rectangle to shape and return as array [distance, shortest segment]
     * @param {Shape} shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @returns {number} distance from rectangle to shape
     * @returns {Segment} shortest segment between rectangle and shape (started at rectangle, ended at shape)
     */
    distanceTo(shape) {
        let shortestDistanceInfo = [Number.MAX_SAFE_INTEGER, null];
        for (const side of this.toSegments()) {
            const distanceInfo = side.distanceTo(shape);
            if (distanceInfo[0] < shortestDistanceInfo[0]) {
                shortestDistanceInfo = distanceInfo;
            }
        }
        return adoptDistance(this, shortestDistanceInfo);
    }

    /**
     * Return new rectangle translated by vector or by (dx, dy)
     * @param {...*} args - vector or two numbers
     * @returns {Rect}
     */
    translate(...args) {
        const {tx, ty} = new Matrix().translate(...args);
        return this.create(this.x + tx, this.y + ty, this.width, this.height);
    }

    /**
     * Return new rectangle scaled relative to the origin
     * @param {number} sx - scale along x
     * @param {number} sy - scale along y
     * @returns {Rect}
     */
    scale(sx, sy) {
        const {xmin, ymin, xmax, ymax} = this.box.transform(new Matrix().scale(sx, sy));
        return this.create(xmin, ymin, xmax - xmin, ymax - ymin);
    }

    /**
     * Return new polygon: the rectangle rotated by angle around center
     * @param {number} angle - angle in radians, positive is counterclockwise
     * @param {Point} [center=(0,0)] center
     * @returns {Polygon}
     */
    rotate(angle = 0, center = undefined) {
        return adoptOne(this, new Polygon(this).rotate(angle, center));
    }

    /**
     * Return new polygon: the rectangle transformed by an affine matrix
     * @param {Matrix} [m] - affine transformation matrix
     * @returns {Polygon}
     */
    transform(m = new Matrix()) {
        return adoptOne(this, new Polygon(this).transform(m));
    }

    get name() {
        return 'rect';
    }

    /**
     * Return string to draw rectangle in svg
     * @param {Object} attrs - an object with attributes of svg rectangle element
     * @returns {string}
     */
    svg(attrs = {}) {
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
