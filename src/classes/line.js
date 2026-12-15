/**
 * Created by Alex Bol on 2/20/2017.
 */
'use strict';

import {
    intersectLine2Box,
    intersectLine2Line,
    intersectRay2Line,
    intersectSegment2Line
} from '../algorithms/intersection_linear';
import {point2line, segment2line} from '../algorithms/distance_linear';
import {splitShapeByPoints} from '../algorithms/split';
import {Shape} from './shape';
import {Matrix} from './matrix';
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
import {Box} from './box';
import {Point} from './point';
import {Ray} from './ray';
import {Segment} from './segment';
import {Vector} from './vector';

/**
 * Class representing a line
 * @type {Line}
 */
export class Line extends Shape {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'line';
    }

    /**
     * Line may be constructed by point and normal vector or by two points that a line passes through
     * @param {Point} pt - point that a line passes through
     * @param {Vector|Point} norm - normal vector to a line or second point a line passes through
     */
    constructor(...args) {
        super();
        // Brand checks are read inline here, not through isPoint()/isVector(): this read site sees
        // only points and vectors and stays monomorphic, while the shared helpers see every shape
        // type and are megamorphic in mixed workloads (ADR 0001, section 4)
        /**
         * Point a line passes through
         * @type {Point}
         */
        this.pt = new Point();
        /**
         * Normal vector to a line <br/>
         * Vector is normalized (length == 1)<br/>
         * Direction of the vector is chosen to satisfy inequality norm * p >= 0
         * @type {Vector}
         */
        this.norm = new Vector(0, 1);

        if (args.length === 0) {
            return;
        }

        if (args.length === 1 && args[0] instanceof Object && args[0].name === 'line') {
            let {pt, norm} = args[0];
            this.pt = new Point(pt);
            this.norm = new Vector(norm);
            return;
        }

        if (args.length === 2) {
            let a1 = args[0];
            let a2 = args[1];

            if (a1 != null && a1[KIND] === 'point' && a2 != null && a2[KIND] === 'point') {
                this.pt = a1;
                this.norm = Line.points2norm(a1, a2);
                if (this.norm.dot(new Vector(this.pt.x, this.pt.y)) >= 0) {
                    this.norm.invert();
                }
                return;
            }

            if (a1 != null && a1[KIND] === 'point' && a2 != null && a2[KIND] === 'vector') {
                if (EQ_0(a2.x) && EQ_0(a2.y)) {
                    throw Errors.ILLEGAL_PARAMETERS;
                }
                this.pt = a1.clone();
                this.norm = a2.clone();
                this.norm = this.norm.normalize();
                if (this.norm.dot(new Vector(this.pt.x, this.pt.y)) >= 0) {
                    this.norm.invert();
                }
                return;
            }

            if (a1 != null && a1[KIND] === 'vector' && a2 != null && a2[KIND] === 'point') {
                if (EQ_0(a1.x) && EQ_0(a1.y)) {
                    throw Errors.ILLEGAL_PARAMETERS;
                }
                this.pt = a2.clone();
                this.norm = a1.clone();
                this.norm = this.norm.normalize();
                if (this.norm.dot(new Vector(this.pt.x, this.pt.y)) >= 0) {
                    this.norm.invert();
                }
                return;
            }
        }

        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Builds a new Line of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(pt, norm)</code>.
     * @protected
     * @returns {Line}
     */
    create(pt, norm) {
        return new this.constructor(pt, norm);
    }

    /**
     * Return new cloned instance of line
     * @returns {Line}
     */
    clone() {
        return this.create(this.pt, this.norm);
    }

    /* The following methods need for implementation of Edge interface
    /**
     * Line has no start point
     * @returns {undefined}
     */
    get start() {
        return undefined;
    }

    /**
     * Line has no end point
     */
    get end() {
        return undefined;
    }

    /**
     * Return positive infinity number as length
     * @returns {number}
     */
    get length() {
        return Number.POSITIVE_INFINITY;
    }

    /**
     * Returns infinite box
     * @returns {Box}
     */
    get box() {
        return new Box(
            Number.NEGATIVE_INFINITY,
            Number.NEGATIVE_INFINITY,
            Number.POSITIVE_INFINITY,
            Number.POSITIVE_INFINITY
        );
    }

    /**
     * Middle point is undefined
     * @returns {undefined}
     */
    get middle() {
        return undefined;
    }

    /**
     * Slope of the line - angle in radians between line and axe x from 0 to 2PI
     * @returns {number} - slope of the line
     */
    get slope() {
        let vec = new Vector(this.norm.y, -this.norm.x);
        return vec.slope;
    }

    /**
     * Get coefficients [A,B,C] of a standard line equation in the form Ax + By = C
     * @code [A, B, C] = line.standard
     * @returns {number[]} - array of coefficients
     */
    get standard() {
        let A = this.norm.x;
        let B = this.norm.y;
        let C = this.norm.dot(new Vector(this.pt.x, this.pt.y));

        return [A, B, C];
    }

    /**
     * Return true if parallel or incident to other line
     * @param {Line} other_line - line to check
     * @returns {boolean}
     */
    parallelTo(other_line) {
        return EQ_0(this.norm.cross(other_line.norm));
    }

    /**
     * Returns true if incident to other line
     * @param {Line} other_line - line to check
     * @returns {boolean}
     */
    incidentTo(other_line) {
        return this.parallelTo(other_line) && this.pt.on(other_line);
    }

    /**
     * Returns true if point belongs to line
     * @param {Point} pt Query point
     * @returns {boolean}
     */
    contains(pt) {
        if (this.pt.equalTo(pt)) {
            return true;
        }
        /* Line contains point if vector to point is orthogonal to the line normal vector */
        let vec = new Vector(this.pt, pt);
        return EQ_0(this.norm.dot(vec));
    }

    /**
     * Return coordinate of the point that lies on the line in the transformed
     * coordinate system where center is the projection of the point(0,0) to
     * the line and axe y is collinear to the normal vector. <br/>
     * This method assumes that point lies on the line and does not check it
     * @param {Point} pt - point on a line
     * @returns {number}
     */
    coord(pt) {
        return new Vector(pt.x, pt.y).cross(this.norm);
    }

    /**
     * Returns array of intersection points
     * @param {Shape} shape - shape to intersect with
     * @returns {Point[]}
     */
    intersect(shape) {
        if (isPoint(shape)) {
            return adoptEach(this, this.contains(shape) ? [shape] : []);
        }

        if (isLine(shape)) {
            return adoptEach(this, intersectLine2Line(this, shape));
        }

        if (isRay(shape)) {
            return adoptEach(this, intersectRay2Line(shape, this));
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            return adoptEach(this, intersectLine2Box(this, shape));
        }

        if (isSegment(shape)) {
            return adoptEach(this, intersectSegment2Line(shape, this));
        }

        // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
        if (isCircle(shape) || isArc(shape) || isPolygon(shape) || isMultiline(shape)) {
            return adoptEach(this, shape.intersect(this));
        }
    }

    /**
     * Calculate distance and shortest segment from line to shape and returns array [distance, shortest_segment]
     * @param {Shape} shape Shape of the one of the types Point, Circle, Segment, Arc, Rect, Polygon
     * @returns {[number, Segment]}
     */
    distanceTo(shape) {
        switch (kindOf(shape)) {
            case 'box':
                throw Errors.BOX_IS_NOT_A_SHAPE;
            case 'point': {
                let [distance, shortest_segment] = point2line(shape, this);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            case 'segment': {
                let [distance, shortest_segment] = segment2line(shape, this);
                return adoptDistance(this, [distance, shortest_segment.reverse()]);
            }
            // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
            case 'circle':
            case 'arc':
            case 'rect':
            case 'polygon':
                return adoptDistance(this, shape.distanceFrom(this));
        }
    }

    /**
     * Split line with a point or array of points and return array of shapes ordered along the line
     * (in the direction of the line, i.e. the normal vector rotated clockwise).<br/>
     * Split by one point returns two opposite rays: the first ray goes from the point backward to infinity,
     * the second one goes from the point forward. Split by array of points returns
     * [ray, segment, ..., segment, ray], so the result may be passed to the Multiline constructor.<br/>
     * Assumed (but not checked) that all points lay on the line
     * @param {Point | Point[]} pt
     * @returns {MultilineShapes}
     */
    split(pt) {
        if (isPoint(pt)) {
            // Issue #267: the leading ray must have the opposite normal, otherwise both rays coincide
            return adoptEach(this, [new Ray(pt, this.norm.invert()), new Ray(pt, this.norm)]);
        }
        // Shared with Multiline (ADR 0001, section 2): finite pieces as segments, the two infinite ends as null
        if (pt.length === 0) {
            return adoptEach(this, [this.clone()]);
        }
        const pieces = splitShapeByPoints(this, pt);
        // [null, null] when all points coincide: both rays start at the first point
        const first = pieces.length > 2 ? pieces[1].start : this.sortPoints(pt)[0];
        const last = pieces.length > 2 ? pieces[pieces.length - 2].end : first;
        pieces[0] = new Ray(first, this.norm.invert());
        pieces[pieces.length - 1] = new Ray(last, this.norm);
        return adoptEach(this, pieces);
    }

    /**
     * Return new line rotated by angle
     * @param {number} angle - angle in radians
     * @param {Point} center - center of rotation
     */
    rotate(angle, center = new Point()) {
        return this.create(this.pt.rotate(angle, center), this.norm.rotate(angle));
    }

    /**
     * Return new line transformed by affine transformation matrix
     * @param {Matrix} m - affine transformation matrix (a,b,c,d,tx,ty)
     * @returns {Line}
     * @throws {ReferenceError} If the transformation collapses the line to a point
     */
    transform(m) {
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
     * @param {Point[]} pts - array of points
     * @returns {Point[]} new array sorted
     */
    sortPoints(pts) {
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

    get name() {
        return 'line';
    }

    /**
     * Return string to draw svg segment representing line inside given box
     * @param {Box} box Box representing drawing area
     * @param {Object} attrs - an object with attributes of svg circle element
     */
    svg(box, attrs = {}) {
        let ip = intersectLine2Box(this, box);
        if (ip.length === 0) return '';
        let ps = ip[0];
        let pe = ip.length === 2 ? ip[1] : ip.find(pt => !pt.equalTo(ps));
        if (pe === undefined) pe = ps;
        let segment = new Segment(ps, pe);
        return segment.svg(attrs);
    }

    static points2norm(pt1, pt2) {
        if (pt1.equalTo(pt2)) {
            throw Errors.ILLEGAL_PARAMETERS;
        }
        let vec = new Vector(pt1, pt2);
        let unit = vec.normalize();
        return unit.rotate90CCW();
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
