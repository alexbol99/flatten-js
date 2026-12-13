/**
 * Created by Alex Bol on 3/10/2017.
 */

'use strict';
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
import {EQ_0} from '../utils/utils';
import {Matrix} from './matrix';
import {Box} from './box';
import {Line} from './line';
import {Point} from './point';
import {Vector} from './vector';

/**
 * Class representing a segment
 * @type {Segment}
 */
export class Segment extends Shape {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'segment';
    }

    /**
     *
     * @param {Point} ps - start point
     * @param {Point} pe - end point
     */
    constructor(...args) {
        super();
        // Brand checks are read inline here, not through isPoint()/isVector(): this read site sees
        // only points and vectors and stays monomorphic, while the shared helpers see every shape
        // type and are megamorphic in mixed workloads (ADR 0001, section 4)
        /**
         * Start point
         * @type {Point}
         */
        this.ps = new Point();
        /**
         * End Point
         * @type {Point}
         */
        this.pe = new Point();

        if (args.length === 0) {
            return;
        }

        if (args.length === 1 && args[0] instanceof Array && args[0].length === 4) {
            let coords = args[0];
            this.ps = new Point(coords[0], coords[1]);
            this.pe = new Point(coords[2], coords[3]);
            return;
        }

        if (args.length === 1 && args[0] instanceof Object && args[0].name === 'segment') {
            let {ps, pe} = args[0];
            this.ps = new Point(ps.x, ps.y);
            this.pe = new Point(pe.x, pe.y);
            return;
        }

        // second point omitted issue #84
        if (args.length === 1 && args[0] != null && args[0][KIND] === 'point') {
            this.ps = args[0].clone();
            return;
        }

        if (
            args.length === 2 &&
            args[0] != null &&
            args[0][KIND] === 'point' &&
            args[1] != null &&
            args[1][KIND] === 'point'
        ) {
            this.ps = args[0].clone();
            this.pe = args[1].clone();
            return;
        }

        if (args.length === 4) {
            this.ps = new Point(args[0], args[1]);
            this.pe = new Point(args[2], args[3]);
            return;
        }

        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Builds a new Segment of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(start, end)</code>.
     * @protected
     * @returns {Segment}
     */
    create(start, end) {
        return new this.constructor(start, end);
    }

    /**
     * Return new cloned instance of segment
     * @returns {Segment}
     */
    clone() {
        return this.create(this.start, this.end);
    }

    /**
     * Start point
     * @returns {Point}
     */
    get start() {
        return this.ps;
    }

    /**
     * End point
     * @returns {Point}
     */
    get end() {
        return this.pe;
    }

    /**
     * Returns array of start and end point
     * @returns [Point,Point]
     */
    get vertices() {
        return [this.ps.clone(), this.pe.clone()];
    }

    /**
     * Length of a segment
     * @returns {number}
     */
    get length() {
        return this.start.distanceTo(this.end)[0];
    }

    /**
     * Slope of the line - angle to axe x in radians from 0 to 2PI
     * @returns {number}
     */
    get slope() {
        let vec = new Vector(this.start, this.end);
        return vec.slope;
    }

    /**
     * Bounding box
     * @returns {Box}
     */
    get box() {
        return new Box(
            Math.min(this.start.x, this.end.x),
            Math.min(this.start.y, this.end.y),
            Math.max(this.start.x, this.end.x),
            Math.max(this.start.y, this.end.y)
        );
    }

    /**
     * Returns true if equals to query segment, false otherwise
     * @param {Segment} seg - query segment
     * @returns {boolean}
     */
    equalTo(seg) {
        return this.ps.equalTo(seg.ps) && this.pe.equalTo(seg.pe);
    }

    /**
     * Returns true if segment contains point
     * @param {Point} pt Query point
     * @returns {boolean}
     */
    contains(pt) {
        return EQ_0(this.distanceToPoint(pt));
    }

    /**
     * Returns array of intersection points between segment and other shape
     * @param {Shape} shape - Shape of the one of supported types <br/>
     * @returns {Point[]}
     */
    intersect(shape) {
        if (isPoint(shape)) {
            return adoptEach(this, this.contains(shape) ? [shape] : []);
        }

        if (isLine(shape)) {
            return adoptEach(this, intersectSegment2Line(this, shape));
        }

        if (isRay(shape)) {
            return adoptEach(this, intersectRay2Segment(shape, this));
        }

        if (isSegment(shape)) {
            return adoptEach(this, intersectSegment2Segment(this, shape));
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            return adoptEach(this, intersectSegment2Box(this, shape));
        }

        // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
        if (isCircle(shape) || isArc(shape) || isPolygon(shape) || isMultiline(shape)) {
            return adoptEach(this, shape.intersect(this));
        }
    }

    /**
     * Calculate distance and shortest segment from segment to shape and return as array [distance, shortest segment]
     * @param {Shape} shape Shape of the one of supported types Point, Line, Circle, Segment, Arc, Rect, Polygon or Planar Set
     * @returns {[number, Segment]} shortest segment between segment and shape (started at segment, ended at shape)
     */
    distanceTo(shape) {
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                let [dist, shortest_segment] = point2segment(shape, this);
                return adoptDistance(this, [dist, shortest_segment.reverse()]);
            }
            case 'line':
                return adoptDistance(this, segment2line(this, shape));
            case 'segment':
                return adoptDistance(this, segment2segment(this, shape));
            case 'planarset':
                return adoptDistance(this, shape2planarSet(this, shape));
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'circle':
            case 'arc':
            case 'rect':
            case 'polygon':
            case 'multiline':
                return adoptDistance(this, shape.distanceFrom(this));
        }
    }

    /**
     * Returns unit vector in the direction from start to end
     * @returns {Vector}
     */
    tangentInStart() {
        let vec = new Vector(this.start, this.end);
        return adoptOne(this, vec.normalize());
    }

    /**
     * Return unit vector in the direction from end to start
     * @returns {Vector}
     */
    tangentInEnd() {
        let vec = new Vector(this.end, this.start);
        return adoptOne(this, vec.normalize());
    }

    /**
     * Returns new segment with swapped start and end points
     * @returns {Segment}
     */
    reverse() {
        return this.create(this.end, this.start);
    }

    /**
     * When point belongs to segment, return array of two segments split by given point,
     * if point is inside segment. Returns clone of this segment if query point is incident
     * to start or end point of the segment. Returns empty array if point does not belong to segment
     * @param {Point} pt Query point
     * @returns {Segment[]}
     */
    split(pt) {
        if (this.start.equalTo(pt)) return [null, this.clone()];

        if (this.end.equalTo(pt)) return [this.clone(), null];

        return [this.create(this.start, pt), this.create(pt, this.end)];
    }

    /**
     * Return middle point of the segment
     * @returns {Point}
     */
    middle() {
        return adoptOne(this, new Point((this.start.x + this.end.x) / 2, (this.start.y + this.end.y) / 2));
    }

    /**
     * Get point at given length
     * @param {number} length - The length along the segment
     * @returns {Point}
     */
    pointAtLength(length) {
        if (length > this.length || length < 0) return null;
        if (length == 0) return adoptOne(this, this.start);
        if (length == this.length) return adoptOne(this, this.end);
        let factor = length / this.length;
        return adoptOne(
            this,
            new Point(
                (this.end.x - this.start.x) * factor + this.start.x,
                (this.end.y - this.start.y) * factor + this.start.y
            )
        );
    }

    distanceToPoint(pt) {
        let [dist, ...rest] = point2segment(pt, this);
        return dist;
    }

    definiteIntegral(ymin = 0.0) {
        let dx = this.end.x - this.start.x;
        let dy1 = this.start.y - ymin;
        let dy2 = this.end.y - ymin;
        return (dx * (dy1 + dy2)) / 2;
    }

    /**
     * Return new segment transformed using affine transformation matrix
     * @param {Matrix} matrix - affine transformation matrix
     * @returns {Segment} - transformed segment
     */
    transform(matrix = new Matrix()) {
        return this.create(this.ps.transform(matrix), this.pe.transform(matrix));
    }

    /**
     * Returns true if segment start is equal to segment end up to DP_TOL
     * @returns {boolean}
     */
    isZeroLength() {
        return this.ps.equalTo(this.pe);
    }

    /**
     * Sort given array of points from segment start to end, assuming all points lay on the segment
     * @param {Point[]} - array of points
     * @returns {Point[]} new array sorted
     */
    sortPoints(pts) {
        let line = new Line(this.start, this.end);
        return line.sortPoints(pts);
    }

    get name() {
        return 'segment';
    }

    /**
     * Return string to draw segment in svg
     * @param {Object} attrs - an object with attributes for svg path element,
     * like "stroke", "strokeWidth" <br/>
     * Defaults are stroke:"black", strokeWidth:"1"
     * @returns {string}
     */
    svg(attrs = {}) {
        return `\n<line x1="${this.start.x}" y1="${this.start.y}" x2="${this.end.x}" y2="${this.end.y}" ${convertToString(attrs)} />`;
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
