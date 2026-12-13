/**
 * Created by Alex Bol on 3/17/2017.
 */

import {ray_shoot} from '../algorithms/ray_shooting';
import {Arc} from './arc';
import {PIx2, INSIDE, OUTSIDE, OVERLAP_SAME, OVERLAP_OPPOSITE} from '../utils/constants';
import {KIND, isArc, isLine, isRay, isSegment} from '../utils/kind';
import {EQ} from '../utils/utils';
import type {Inclusion, Overlap} from '../utils/constants';
import type {Box} from './box';
import type {Point} from './point';
import type {Segment} from './segment';
import type {Line} from './line';
import type {Ray} from './ray';
import type {Face} from './face';
import type {Polygon} from './polygon';
import type {ShapeJSON} from './shape';

/** Shape of a polygon edge */
export type EdgeShape = Segment | Arc;

/** Shape of a multiline edge: only the first and the last edges may be rays, and a line may only be the single edge */
export type MultilineEdgeShape = Segment | Arc | Ray | Line;

/**
 * Class representing an edge of polygon. Edge shape may be Segment or Arc.
 * Each edge contains references to the next and previous edges in the face of the polygon.
 * An edge of a [multiline]{@link Multiline} may also be a Ray or a Line, see {@link MultilineEdge}.
 * @typeParam S - shape of the edge, Segment or Arc for an edge of a polygon
 */
export class Edge<S extends MultilineEdgeShape = EdgeShape> {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     */
    get [KIND](): 'edge' {
        return 'edge';
    }

    /** Shape of the edge: Segment or Arc */
    declare shape: S;
    /** Pointer to the next edge in the face */
    declare next: Edge<S>;
    /** Pointer to the previous edge in the face */
    declare prev: Edge<S>;
    /** Pointer to the face containing this edge */
    declare face: Face;
    /** "Arc distance" from the face start */
    declare arc_length: number;
    /** Start inclusion flag (inside/outside/boundary) */
    declare bvStart: Inclusion | undefined;
    /** End inclusion flag (inside/outside/boundary) */
    declare bvEnd: Inclusion | undefined;
    /** Edge inclusion flag (INSIDE, OUTSIDE, BOUNDARY) */
    declare bv: Inclusion | undefined;
    /** Overlap flag for boundary edge (OVERLAP_SAME/OVERLAP_OPPOSITE) */
    declare overlap: Overlap | undefined;

    /**
     * Construct new instance of edge
     * @param shape Shape of type Segment or Arc
     */
    constructor(shape: S) {
        this.shape = shape;
        // next, prev and face are typed as set (as in the 1.x typings): an edge gets them when it is
        // added to a face or a multiline
        this.next = undefined as unknown as Edge<S>;
        this.prev = undefined as unknown as Edge<S>;
        this.face = undefined as unknown as Face;
        this.arc_length = 0;
        this.bvStart = undefined;
        this.bvEnd = undefined;
        this.bv = undefined;
        this.overlap = undefined;
    }

    /**
     * Get edge start point
     */
    get start(): S['start'] {
        return this.shape.start;
    }

    /**
     * Get edge end point
     */
    get end(): S['end'] {
        return this.shape.end;
    }

    /**
     * Get edge length
     */
    get length(): number {
        return this.shape.length;
    }

    /**
     * Get bounding box of the edge
     */
    get box(): Box {
        return this.shape.box;
    }

    get isSegment(): boolean {
        return isSegment(this.shape);
    }

    get isArc(): boolean {
        return isArc(this.shape);
    }

    get isLine(): boolean {
        return isLine(this.shape);
    }

    get isRay(): boolean {
        return isRay(this.shape);
    }

    /**
     * Get middle point of the edge
     */
    middle(): Point {
        // Segment or Arc: Line and Ray have no middle() (a call throws TypeError, as in 1.x)
        return (this.shape as EdgeShape).middle();
    }

    /**
     * Get point at given length
     * @param length - The length along the edge
     */
    pointAtLength(length: number): Point | null {
        // Segment or Arc, as middle()
        return (this.shape as EdgeShape).pointAtLength(length);
    }

    /**
     * Returns true if point belongs to the edge, false otherwise
     * @param pt - test point
     */
    contains(pt: Point): boolean {
        return this.shape.contains(pt);
    }

    /**
     * Set inclusion flag of the edge with respect to another polygon
     * Inclusion flag is one of INSIDE, OUTSIDE, BOUNDARY
     * @param polygon
     */
    setInclusion(polygon: Polygon): Inclusion {
        if (this.bv !== undefined) return this.bv;

        if (isLine(this.shape) || isRay(this.shape)) {
            this.bv = OUTSIDE;
            return this.bv;
        }

        // A segment or an arc (lines and rays returned above): both ends are set
        if (this.bvStart === undefined) {
            this.bvStart = ray_shoot(polygon, this.start!);
        }
        if (this.bvEnd === undefined) {
            this.bvEnd = ray_shoot(polygon, this.end!);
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
            const bvMiddle = ray_shoot(polygon, this.middle());
            // let boundary = this.middle().distanceTo(polygon)[0] < 10*getTolerance();
            // let bvMiddle = boundary ? BOUNDARY : ray_shoot(polygon, this.middle());
            this.bv = bvMiddle;
        }
        return this.bv;
    }

    /**
     * Return the overlap direction of two coincident shapes without changing edges.
     * @param shape1
     * @param shape2
     * @returns OVERLAP_SAME, OVERLAP_OPPOSITE, or undefined
     */
    static getOverlap(shape1: MultilineEdgeShape, shape2: MultilineEdgeShape): Overlap | undefined {
        const segment1 = isSegment(shape1);
        const segment2 = isSegment(shape2);
        const arc1 = isArc(shape1);
        const arc2 = isArc(shape2);
        if (!(segment1 || arc1) || !(segment2 || arc2)) return undefined;

        // Both are segments or arcs here: the checks above are kept in booleans, which do not narrow
        const s1 = shape1 as EdgeShape;
        const s2 = shape2 as EdgeShape;

        // Matching endpoints determine a segment, but arcs can take different paths.
        if (!(segment1 && segment2) && !s1.middle().equalTo(s2.middle())) return undefined;

        if (s1.start.equalTo(s2.start) && s1.end.equalTo(s2.end)) {
            // Full circles have identical endpoints and midpoints in either direction.
            if (
                arc1 &&
                arc2 &&
                EQ((s1 as Arc).sweep, PIx2) &&
                EQ((s2 as Arc).sweep, PIx2) &&
                (s1 as Arc).counterClockwise !== (s2 as Arc).counterClockwise
            ) {
                return OVERLAP_OPPOSITE;
            }
            return OVERLAP_SAME;
        }
        if (s1.start.equalTo(s2.end) && s1.end.equalTo(s2.start)) {
            return OVERLAP_OPPOSITE;
        }
        return undefined;
    }

    /**
     * Set overlapping between two coincident boundary edges
     * Overlapping flag is one of OVERLAP_SAME or OVERLAP_OPPOSITE
     * @param edge
     */
    setOverlap(edge: Edge<MultilineEdgeShape>): void {
        const flag = Edge.getOverlap(this.shape, edge.shape);

        /* Do not update overlap flag if already set on previous chain */
        if (this.overlap === undefined) this.overlap = flag;
        if (edge.overlap === undefined) edge.overlap = flag;
    }

    /**
     * Returns string to be added to the "d" attribute of a path: the edge from its start, which is the
     * current point of the path
     */
    svg(): string {
        if (isSegment(this.shape)) {
            return ` L${this.shape.end.x},${this.shape.end.y}`;
        } else if (isArc(this.shape)) {
            const arc = this.shape;
            let largeArcFlag;
            const sweepFlag = arc.counterClockwise ? '1' : '0';

            // Draw full circe arc as special case: split it into two half-circles
            if (EQ(arc.sweep, 2 * Math.PI)) {
                const sign = arc.counterClockwise ? 1 : -1;
                const halfArc1 = new Arc(
                    arc.pc,
                    arc.r,
                    arc.startAngle,
                    arc.startAngle + sign * Math.PI,
                    arc.counterClockwise
                );
                const halfArc2 = new Arc(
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
        // Lines and rays are not drawn here (Multiline.dpath() clips them): undefined, as in 1.x
        return undefined as unknown as string;
    }

    toJSON(): ShapeJSON {
        return this.shape.toJSON();
    }
}

/** Edge of a [multiline]{@link Multiline}: its shape may also be a Ray or a Line */
export type MultilineEdge = Edge<MultilineEdgeShape>;
