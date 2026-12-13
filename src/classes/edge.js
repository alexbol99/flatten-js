/**
 * Created by Alex Bol on 3/17/2017.
 */

import {ray_shoot} from '../algorithms/ray_shooting';
import {Arc} from './arc';
import {PIx2, INSIDE, OUTSIDE, OVERLAP_SAME, OVERLAP_OPPOSITE} from '../utils/constants';
import {KIND, isArc, isLine, isRay, isSegment} from '../utils/kind';
import {EQ} from '../utils/utils';

/**
 * Class representing an edge of polygon. Edge shape may be Segment or Arc.
 * Each edge contains references to the next and previous edges in the face of the polygon.
 *
 * @type {Edge}
 */
export class Edge {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'edge';
    }

    /**
     * Construct new instance of edge
     * @param {Shape} shape Shape of type Segment or Arc
     */
    constructor(shape) {
        /**
         * Shape of the edge: Segment or Arc
         * @type {Segment|Arc}
         */
        this.shape = shape;
        /**
         * Pointer to the next edge in the face
         * @type {Edge}
         */
        this.next = undefined;
        /**
         * Pointer to the previous edge in the face
         * @type {Edge}
         */
        this.prev = undefined;
        /**
         * Pointer to the face containing this edge
         * @type {Face}
         */
        this.face = undefined;
        /**
         * "Arc distance" from the face start
         * @type {number}
         */
        this.arc_length = 0;
        /**
         * Start inclusion flag (inside/outside/boundary)
         * @type {*}
         */
        this.bvStart = undefined;
        /**
         * End inclusion flag (inside/outside/boundary)
         * @type {*}
         */
        this.bvEnd = undefined;
        /**
         * Edge inclusion flag (INSIDE, OUTSIDE, BOUNDARY)
         * @type {*}
         */
        this.bv = undefined;
        /**
         * Overlap flag for boundary edge (OVERLAP_SAME/OVERLAP_OPPOSITE)
         * @type {*}
         */
        this.overlap = undefined;
    }

    /**
     * Get edge start point
     */
    get start() {
        return this.shape.start;
    }

    /**
     * Get edge end point
     */
    get end() {
        return this.shape.end;
    }

    /**
     * Get edge length
     */
    get length() {
        return this.shape.length;
    }

    /**
     * Get bounding box of the edge
     * @returns {Box}
     */
    get box() {
        return this.shape.box;
    }

    get isSegment() {
        return isSegment(this.shape);
    }

    get isArc() {
        return isArc(this.shape);
    }

    get isLine() {
        return isLine(this.shape);
    }

    get isRay() {
        return isRay(this.shape);
    }

    /**
     * Get middle point of the edge
     * @returns {Point}
     */
    middle() {
        return this.shape.middle();
    }

    /**
     * Get point at given length
     * @param {number} length - The length along the edge
     * @returns {Point}
     */
    pointAtLength(length) {
        return this.shape.pointAtLength(length);
    }

    /**
     * Returns true if point belongs to the edge, false otherwise
     * @param {Point} pt - test point
     */
    contains(pt) {
        return this.shape.contains(pt);
    }

    /**
     * Set inclusion flag of the edge with respect to another polygon
     * Inclusion flag is one of INSIDE, OUTSIDE, BOUNDARY
     * @param polygon
     */
    setInclusion(polygon) {
        if (this.bv !== undefined) return this.bv;

        if (isLine(this.shape) || isRay(this.shape)) {
            this.bv = OUTSIDE;
            return this.bv;
        }

        if (this.bvStart === undefined) {
            this.bvStart = ray_shoot(polygon, this.start);
        }
        if (this.bvEnd === undefined) {
            this.bvEnd = ray_shoot(polygon, this.end);
        }
        /* At least one end outside - the whole edge outside */
        if (this.bvStart === OUTSIDE || this.bvEnd == OUTSIDE) {
            this.bv = OUTSIDE;
        }
        /* At least one end inside - the whole edge inside */
        else if (this.bvStart === INSIDE || this.bvEnd == INSIDE) {
            this.bv = INSIDE;
        }
        /* Both are boundary - check the middle point */
        else {
            let bvMiddle = ray_shoot(polygon, this.middle());
            // let boundary = this.middle().distanceTo(polygon)[0] < 10*getTolerance();
            // let bvMiddle = boundary ? BOUNDARY : ray_shoot(polygon, this.middle());
            this.bv = bvMiddle;
        }
        return this.bv;
    }

    /**
     * Return the overlap direction of two coincident shapes without changing edges.
     * @param {Segment|Arc} shape1
     * @param {Segment|Arc} shape2
     * @returns {number|undefined} OVERLAP_SAME, OVERLAP_OPPOSITE, or undefined
     */
    static getOverlap(shape1, shape2) {
        const segment1 = isSegment(shape1);
        const segment2 = isSegment(shape2);
        const arc1 = isArc(shape1);
        const arc2 = isArc(shape2);
        if (!(segment1 || arc1) || !(segment2 || arc2)) return undefined;

        // Matching endpoints determine a segment, but arcs can take different paths.
        if (!(segment1 && segment2) && !shape1.middle().equalTo(shape2.middle())) return undefined;

        if (shape1.start.equalTo(shape2.start) && shape1.end.equalTo(shape2.end)) {
            // Full circles have identical endpoints and midpoints in either direction.
            if (
                arc1 &&
                arc2 &&
                EQ(shape1.sweep, PIx2) &&
                EQ(shape2.sweep, PIx2) &&
                shape1.counterClockwise !== shape2.counterClockwise
            ) {
                return OVERLAP_OPPOSITE;
            }
            return OVERLAP_SAME;
        }
        if (shape1.start.equalTo(shape2.end) && shape1.end.equalTo(shape2.start)) {
            return OVERLAP_OPPOSITE;
        }
        return undefined;
    }

    /**
     * Set overlapping between two coincident boundary edges
     * Overlapping flag is one of OVERLAP_SAME or OVERLAP_OPPOSITE
     * @param edge
     */
    setOverlap(edge) {
        const flag = Edge.getOverlap(this.shape, edge.shape);

        /* Do not update overlap flag if already set on previous chain */
        if (this.overlap === undefined) this.overlap = flag;
        if (edge.overlap === undefined) edge.overlap = flag;
    }

    svg() {
        if (isSegment(this.shape)) {
            return ` L${this.shape.end.x},${this.shape.end.y}`;
        } else if (isArc(this.shape)) {
            let arc = this.shape;
            let largeArcFlag;
            let sweepFlag = arc.counterClockwise ? '1' : '0';

            // Draw full circe arc as special case: split it into two half-circles
            if (EQ(arc.sweep, 2 * Math.PI)) {
                let sign = arc.counterClockwise ? 1 : -1;
                let halfArc1 = new Arc(
                    arc.pc,
                    arc.r,
                    arc.startAngle,
                    arc.startAngle + sign * Math.PI,
                    arc.counterClockwise
                );
                let halfArc2 = new Arc(
                    arc.pc,
                    arc.r,
                    arc.startAngle + sign * Math.PI,
                    arc.endAngle,
                    arc.counterClockwise
                );

                largeArcFlag = '0';

                return ` A${halfArc1.r},${halfArc1.r} 0 ${largeArcFlag},${sweepFlag} ${halfArc1.end.x},${halfArc1.end.y}
                    A${halfArc2.r},${halfArc2.r} 0 ${largeArcFlag},${sweepFlag} ${halfArc2.end.x},${halfArc2.end.y}`;
            } else {
                largeArcFlag = arc.sweep <= Math.PI ? '0' : '1';

                return ` A${arc.r},${arc.r} 0 ${largeArcFlag},${sweepFlag} ${arc.end.x},${arc.end.y}`;
            }
        }
    }

    toJSON() {
        return this.shape.toJSON();
    }
}
