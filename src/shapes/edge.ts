/**
 * Created by Alex Bol on 3/17/2017.
 */

import {Arc} from './arc';
import {PIx2, OVERLAP_SAME, OVERLAP_OPPOSITE} from '../utils/constants';
import {KIND, isArc, isLine, isRay, isSegment} from '../utils/kind';
import {EQ} from '../utils/utils';
import type {Inclusion, Overlap} from '../utils/constants';
import type {Box} from '../math/box';
import type {Point} from './point';
import type {Segment} from './segment';
import type {Line} from './line';
import type {Ray} from './ray';
import type {Face} from './face';
import type {ShapeJSON} from './shape';
import type {ToleranceOptions} from '../types';

/** Shape of a polygon edge */
export type EdgeShape = Segment | Arc;

/** Shape of a multiline edge: only the first and the last edges may be rays, and a line may only be the single edge */
export type MultilineEdgeShape = Segment | Arc | Ray | Line;

/**
 * Write access to {@link Edge.arc_length}, which is read only in the public typings
 * @internal
 */
export type ArcLengthOwner = {arc_length: number};

/**
 * Class representing an edge of polygon. Edge shape may be Segment or Arc.
 * Each edge contains references to the next and previous edges in the face of the polygon.
 * An edge of a {@link Multiline | multiline} may also be a Ray or a Line, see {@link MultilineEdge}.
 * @typeParam S - shape of the edge, Segment or Arc for an edge of a polygon
 *
 * @example
 * import {Point, Polygon} from '@flatten-js/core';
 *
 * const polygon = new Polygon([[0, 0], [10, 0], [10, 5], [0, 5]]);
 * const edge = polygon.findEdgeByPoint(new Point(10, 2));
 * edge.isSegment; // => true
 * edge.length; // => 5
 * edge.next.start.y; // => 5
 */
export class Edge<S extends MultilineEdgeShape = EdgeShape> {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'edge' {
        return 'edge';
    }

    /** Shape of the edge: Segment or Arc */
    declare shape: S;
    /**
     * Pointer to the next edge in the face or multiline; undefined until the edge is linked,
     * and for the last edge of a multiline. Always set on a {@link PolygonEdge}.
     */
    declare next: Edge<S> | undefined;
    /** Pointer to the previous edge; undefined until the edge is linked, and for the first edge of a multiline */
    declare prev: Edge<S> | undefined;
    /** Pointer to the face containing this edge; undefined for an edge that is in no face */
    declare face: Face | undefined;
    /** "Arc distance" from the face start, kept up to date by the face or multiline. Read only */
    declare readonly arc_length: number;
    /**
     * Start inclusion flag (inside/outside/boundary)
     * @internal
     */
    declare bvStart: Inclusion | undefined;
    /**
     * End inclusion flag (inside/outside/boundary)
     * @internal
     */
    declare bvEnd: Inclusion | undefined;
    /**
     * Edge inclusion flag (INSIDE, OUTSIDE, BOUNDARY)
     * @internal
     */
    declare bv: Inclusion | undefined;
    /**
     * Overlap flag for boundary edge (OVERLAP_SAME/OVERLAP_OPPOSITE)
     * @internal
     */
    declare overlap: Overlap | undefined;

    /**
     * Construct new instance of edge
     * @param shape Shape of type Segment or Arc
     */
    constructor(shape: S) {
        this.shape = shape;
        this.next = undefined;
        this.prev = undefined;
        this.face = undefined;
        (this as ArcLengthOwner).arc_length = 0;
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

    /** True if the shape of the edge is a Segment */
    get isSegment(): boolean {
        return isSegment(this.shape);
    }

    /** True if the shape of the edge is an Arc */
    get isArc(): boolean {
        return isArc(this.shape);
    }

    /** True if the shape of the edge is a Line (the only edge of a multiline) */
    get isLine(): boolean {
        return isLine(this.shape);
    }

    /** True if the shape of the edge is a Ray (the first or the last edge of a multiline) */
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
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    contains(pt: Point, options?: ToleranceOptions): boolean {
        return this.shape.contains(pt, options);
    }

    /**
     * Return the overlap direction of two coincident shapes without changing edges.
     * @param shape1
     * @param shape2
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns OVERLAP_SAME, OVERLAP_OPPOSITE, or undefined
     * @internal
     */
    static getOverlap(
        shape1: MultilineEdgeShape,
        shape2: MultilineEdgeShape,
        options?: ToleranceOptions
    ): Overlap | undefined {
        const segment1 = isSegment(shape1);
        const segment2 = isSegment(shape2);
        const arc1 = isArc(shape1);
        const arc2 = isArc(shape2);
        if (!(segment1 || arc1) || !(segment2 || arc2)) return undefined;

        // Both are segments or arcs here: the checks above are kept in booleans, which do not narrow
        const s1 = shape1 as EdgeShape;
        const s2 = shape2 as EdgeShape;

        // Matching endpoints determine a segment, but arcs can take different paths.
        if (!(segment1 && segment2) && !s1.middle().equalTo(s2.middle(), options)) return undefined;

        if (s1.start.equalTo(s2.start, options) && s1.end.equalTo(s2.end, options)) {
            // Full circles have identical endpoints and midpoints in either direction.
            if (
                arc1 &&
                arc2 &&
                EQ((s1 as Arc).sweep, PIx2, options) &&
                EQ((s2 as Arc).sweep, PIx2, options) &&
                (s1 as Arc).counterClockwise !== (s2 as Arc).counterClockwise
            ) {
                return OVERLAP_OPPOSITE;
            }
            return OVERLAP_SAME;
        }
        if (s1.start.equalTo(s2.end, options) && s1.end.equalTo(s2.start, options)) {
            return OVERLAP_OPPOSITE;
        }
        return undefined;
    }

    /** Returns the SVG path commands that draw the edge from its start point, such as <code>L10,20</code> */
    svg() {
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

    /** Returns the JSON of the shape of the edge */
    toJSON(): ShapeJSON {
        return this.shape.toJSON();
    }
}

/**
 * Edge of a polygon face. A face is a closed ring of edges, so an edge in a face always has
 * its next and previous edges and its face: they are typed as set here.
 */
export interface PolygonEdge extends Edge<EdgeShape> {
    next: PolygonEdge;
    prev: PolygonEdge;
    face: Face;
}

/** Edge of a {@link Multiline | multiline}: its shape may also be a Ray or a Line */
export type MultilineEdge = Edge<MultilineEdgeShape>;
