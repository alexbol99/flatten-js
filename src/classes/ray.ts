'use strict';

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
    isSegment
} from '../utils/kind';
import {EQ_0, GE} from '../utils/utils';
import {Box} from './box';
import {Line} from './line';
import {Segment} from './segment';
import {Vector} from './vector';

/**
 * Class representing a ray (a half-infinite line).
 * @type {Ray}
 */
export class Ray extends Shape {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'ray';
    }

    /**
     * Ray may be constructed by setting an <b>origin</b> point and a <b>normal</b> vector, so that any point <b>x</b>
     * on a ray fit an equation: <br />
     *  (<b>x</b> - <b>origin</b>) * <b>vector</b> = 0 <br />
     * Ray defined by constructor is a right semi-infinite line with respect to the normal vector <br/>
     * If normal vector is omitted ray is considered horizontal (normal vector is (0,1)). <br/>
     * Don't be confused: direction of the normal vector is orthogonal to the ray <br/>
     * @param {Point} pt - start point
     * @param {Vector} norm - normal vector
     */
    constructor(...args) {
        super();
        // Brand checks are read inline here, not through isPoint()/isVector(): this read site sees
        // only points and vectors and stays monomorphic, while the shared helpers see every shape
        // type and are megamorphic in mixed workloads (ADR 0001, section 4)
        this.pt = new Point();
        this.norm = new Vector(0, 1);

        if (args.length === 0) {
            return;
        }

        if (args.length >= 1 && args[0] != null && args[0][KIND] === 'point') {
            this.pt = args[0].clone();
        }

        if (args.length === 1) {
            return;
        }

        if (args.length === 2 && args[1] != null && args[1][KIND] === 'vector') {
            this.norm = args[1].clone();
            return;
        }

        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Builds a new Ray of the same class as this one, see {@link Shape#create}.
     * Methods always call it with <code>(pt, norm)</code>.
     * @protected
     * @returns {Ray}
     */
    create(pt, norm) {
        return new this.constructor(pt, norm);
    }

    /**
     * Return new cloned instance of ray
     * @returns {Ray}
     */
    clone() {
        return this.create(this.pt, this.norm);
    }

    /**
     * Slope of the ray - angle in radians between ray and axe x from 0 to 2PI
     * @returns {number} - slope of the line
     */
    get slope() {
        let vec = new Vector(this.norm.y, -this.norm.x);
        return vec.slope;
    }

    /**
     * Returns half-infinite bounding box of the ray
     * @returns {Box} - bounding box
     */
    get box() {
        let slope = this.slope;
        return new Box(
            slope > Math.PI / 2 && slope < (3 * Math.PI) / 2 ? Number.NEGATIVE_INFINITY : this.pt.x,
            slope >= 0 && slope <= Math.PI ? this.pt.y : Number.NEGATIVE_INFINITY,
            slope >= Math.PI / 2 && slope <= (3 * Math.PI) / 2 ? this.pt.x : Number.POSITIVE_INFINITY,
            (slope >= Math.PI && slope <= 2 * Math.PI) || slope === 0 ? this.pt.y : Number.POSITIVE_INFINITY
        );
    }

    /**
     * Return ray start point
     * @returns {Point} - ray start point
     */
    get start() {
        return this.pt;
    }

    /**
     * Ray has no end point?
     * @returns {undefined}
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
     * Returns true if point belongs to ray
     * @param {Point} pt Query point
     * @returns {boolean}
     */
    contains(pt) {
        if (this.pt.equalTo(pt)) {
            return true;
        }
        /* Ray contains point if vector to point is orthogonal to the ray normal vector
            and cross product from vector to point is positive */
        let vec = new Vector(this.pt, pt);
        return EQ_0(this.norm.dot(vec)) && GE(vec.cross(this.norm), 0);
    }

    /**
     * Return coordinate of the point that lies on the ray in the transformed
     * coordinate system where center is the projection of the point(0,0) to
     * the line containing this ray and axe y is collinear to the normal vector. <br/>
     * This method assumes that point lies on the ray
     * @param {Point} pt - point on a ray
     * @returns {number}
     */
    coord(pt) {
        return new Vector(pt.x, pt.y).cross(this.norm);
    }

    /**
     * Split ray with point and return array of segment and new ray
     * @param {Point} pt
     * @returns [Segment,Ray]
     */
    split(pt) {
        if (!this.contains(pt)) return [];

        if (this.pt.equalTo(pt)) {
            return [this];
        }

        return [adoptOne(this, new Segment(this.pt, pt)), this.create(pt, this.norm)];
    }

    /**
     * Returns array of intersection points between ray and another shape
     * @param {Shape} shape - Shape to intersect with ray
     * @returns {Point[]} array of intersection points
     */
    intersect(shape) {
        if (isPoint(shape)) {
            return adoptEach(this, this.contains(shape) ? [shape] : []);
        }

        if (isSegment(shape)) {
            return adoptEach(this, intersectRay2Segment(this, shape));
        }

        if (isLine(shape)) {
            return adoptEach(this, intersectRay2Line(this, shape));
        }

        if (isRay(shape)) {
            return adoptEach(this, intersectRay2Ray(this, shape));
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            return adoptEach(this, intersectRay2Box(this, shape));
        }

        // Higher-ranked shapes answer by call-back (ADR 0001, section 3)
        if (isCircle(shape) || isArc(shape) || isPolygon(shape) || isMultiline(shape)) {
            return adoptEach(this, shape.intersect(this));
        }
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
     * Return new ray transformed by affine transformation matrix
     * @param {Matrix} m - affine transformation matrix (a,b,c,d,tx,ty)
     * @returns {Ray}
     * @throws {ReferenceError} If the transformation collapses the ray to a point
     */
    transform(m) {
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

    get name() {
        return 'ray';
    }

    /**
     * Return string to draw svg segment representing ray inside given box
     * @param {Box} box Box representing drawing area
     * @param {Object} attrs - an object with attributes of svg segment element
     */
    svg(box, attrs = {}) {
        let line = new Line(this.pt, this.norm);
        let ip = intersectLine2Box(line, box);
        ip = ip.filter(pt => this.contains(pt));
        if (ip.length === 0 || ip.length === 2) return '';
        let segment = new Segment(this.pt, ip[0]);
        return segment.svg(attrs);
    }
}

// adopt() helpers (P3.8): pass results of another class through the receiver's adopt() hook.
// Arrays and [distance, segment] results are new objects built for this call, so they are updated
// in place. An owner without adopt() (a method borrowed with call(), as the compat Box does) keeps
// them unchanged. Each class module has its own copy on purpose: one shared helper sees every
// class at the same property read, which turned megamorphic and slowed distanceTo() and boolean
// operations by about 6% in mixed workloads.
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
