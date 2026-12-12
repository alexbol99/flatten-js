/**
 * Created by Alex Bol on 3/17/2017.
 */

import Flatten from '../flatten';
import {ray_shoot} from '../algorithms/ray_shooting';
import {PIx2, INSIDE, OUTSIDE, OVERLAP_SAME, OVERLAP_OPPOSITE} from '../utils/constants';
import {KIND} from '../utils/kind';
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
         * Edge inclusion flag (Flatten.INSIDE, Flatten.OUTSIDE, Flatten.BOUNDARY)
         * @type {*}
         */
        this.bv = undefined;
        /**
         * Overlap flag for boundary edge (Flatten.OVERLAP_SAME/Flatten.OVERLAP_OPPOSITE)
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
        return this.shape instanceof Flatten.Segment;
    }

    get isArc() {
        return this.shape instanceof Flatten.Arc;
    }

    get isLine() {
        return this.shape instanceof Flatten.Line;
    }

    get isRay() {
        return this.shape instanceof Flatten.Ray;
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
     * Inclusion flag is one of Flatten.INSIDE, Flatten.OUTSIDE, Flatten.BOUNDARY
     * @param polygon
     */
    setInclusion(polygon) {
        if (this.bv !== undefined) return this.bv;

        if (this.shape instanceof Flatten.Line || this.shape instanceof Flatten.Ray) {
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
            // let boundary = this.middle().distanceTo(polygon)[0] < 10*Flatten.DP_TOL;
            // let bvMiddle = boundary ? Flatten.BOUNDARY : ray_shoot(polygon, this.middle());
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
        const segment1 = shape1 instanceof Flatten.Segment;
        const segment2 = shape2 instanceof Flatten.Segment;
        const arc1 = shape1 instanceof Flatten.Arc;
        const arc2 = shape2 instanceof Flatten.Arc;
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
     * Overlapping flag is one of Flatten.OVERLAP_SAME or Flatten.OVERLAP_OPPOSITE
     * @param edge
     */
    setOverlap(edge) {
        const flag = Edge.getOverlap(this.shape, edge.shape);

        /* Do not update overlap flag if already set on previous chain */
        if (this.overlap === undefined) this.overlap = flag;
        if (edge.overlap === undefined) edge.overlap = flag;
    }

    svg() {
        if (this.shape instanceof Flatten.Segment) {
            return ` L${this.shape.end.x},${this.shape.end.y}`;
        } else if (this.shape instanceof Flatten.Arc) {
            let arc = this.shape;
            let largeArcFlag;
            let sweepFlag = arc.counterClockwise ? '1' : '0';

            // Draw full circe arc as special case: split it into two half-circles
            if (EQ(arc.sweep, 2 * Math.PI)) {
                let sign = arc.counterClockwise ? 1 : -1;
                let halfArc1 = new Flatten.Arc(
                    arc.pc,
                    arc.r,
                    arc.startAngle,
                    arc.startAngle + sign * Math.PI,
                    arc.counterClockwise
                );
                let halfArc2 = new Flatten.Arc(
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

Flatten.Edge = Edge;
