/**
 * The steps of the boolean operations that work on intersection points: collect them, sort them, split the edges
 * at them and mark the edges that lie inside or on the boundary of the other polygon. They are the building blocks
 * for a new algorithm of this kind; to combine polygons use {@link BooleanOperations}, and to cut one use
 * {@link Polygon#cut}.
 * @module
 */
import {isLine, isMultiline, isRay} from '../utils/kind';
import {ray_shoot} from '../algorithms/ray_shooting';
import * as Utils from '../utils/utils';
import {Errors} from '../utils/errors';
import * as Constants from '../utils/constants';
import {Multiline} from '../shapes/multiline';
import {Edge} from '../shapes/edge';
import type {EdgeShape, MultilineEdge, MultilineEdgeShape, PolygonEdge} from '../shapes/edge';
import type {Face} from '../shapes/face';
import type {Point} from '../shapes/point';
import type {Polygon} from '../shapes/polygon';
import type {Inclusion, Overlap} from '../utils/constants';
import type {IntersectionPoint, Intersections, ToleranceOptions} from '../types';

/** Polygon or multiline: both split an edge at a point with addVertex() */
interface VertexContainer {
    addVertex(pt: Point, edge: MultilineEdge, options?: ToleranceOptions): MultilineEdge;
}

/** Pair of overlapping boundary chains, one in each polygon */
interface ChainMatch {
    chain1: PolygonEdge[];
    chain2: PolygonEdge[];
    flag: Overlap;
}

/**
 * Return true if edge is the leading ray of a multiline. Such a ray is traversed
 * from infinity towards its origin, so the ray origin is the end of the edge along the multiline
 * (polygon edges are never rays)
 * @param edge
 */
function isLeadingRay(edge: MultilineEdge): boolean {
    return isRay(edge.shape) && edge.prev === undefined && edge.next !== undefined;
}

/**
 * Edge ending at an intersection point. The boolean operations and <code>Polygon.cut()</code> ask for it
 * only where the chain before the point is still in place: a missing edge means the operation could not
 * be completed, so this throws {@link Errors.CANNOT_COMPLETE_BOOLEAN_OPERATION} instead of a TypeError
 * on <code>undefined</code>.
 * @param int_point
 */
export function edgeBefore<E extends MultilineEdge>(int_point: IntersectionPoint<E>): E {
    if (int_point.edge_before === undefined) throw Errors.CANNOT_COMPLETE_BOOLEAN_OPERATION;
    return int_point.edge_before;
}

/**
 * Edge starting at an intersection point; throws like {@link edgeBefore} if it is missing.
 * @param int_point
 */
export function edgeAfter<E extends MultilineEdge>(int_point: IntersectionPoint<E>): E {
    if (int_point.edge_after === undefined) throw Errors.CANNOT_COMPLETE_BOOLEAN_OPERATION;
    return int_point.edge_after;
}

/**
 * Adds an intersection point that lies on an edge to an array of points
 * @param edge - edge the point lies on
 * @param pt - intersection point
 * @param int_points - array to add to
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function addToIntPoints<E extends MultilineEdge>(
    edge: E,
    pt: Point,
    int_points: IntersectionPoint<E>[],
    options?: ToleranceOptions
): void {
    const id = int_points.length;
    // Segment, Arc and Line give two parts (null for an empty one), Ray gives 0, 1 or 2 parts
    let shapes = edge.shape.split(pt, options) as Array<MultilineEdgeShape | null>;

    // if (shapes.length < 2) return;
    if (shapes.length === 0) return; // Point does not belong to edge ?

    // Ray.split() returns a single ray when the point is the ray origin: the point is the start vertex
    if (shapes.length === 1) shapes = [null, shapes[0]];

    let len: number;
    if (shapes[0] === null) {
        // point incident to edge start vertex
        len = 0;
    } else if (shapes[1] === null) {
        // point incident to edge end vertex
        len = edge.shape.length;
    } else {
        // Edge was split into to edges
        len = shapes[0]!.length;
    }

    let is_vertex = Constants.NOT_VERTEX;
    if (Utils.EQ(len, 0, options)) {
        is_vertex |= Constants.START_VERTEX;
    }
    if (Utils.EQ(len, edge.shape.length, options)) {
        is_vertex |= Constants.END_VERTEX;
    }
    // Fix intersection point which is end point of the last edge
    let arc_length: number;
    if (isLine(edge.shape)) {
        // A line is the single edge of a multiline: sort points by their coordinate along the line itself.
        // Do not use coord() of the split rays: the leading ray has the opposite normal (issue #267)
        // and would reverse the order
        arc_length = edge.shape.coord(pt);
    } else if (isLeadingRay(edge)) {
        // The leading ray is traversed from infinity towards its origin, where the next edge starts
        // with arc length 0 (see Multiline.setArcLength). Points farther from the origin come first,
        // so splitByIntersections() always splits the part of the ray that still contains the next points
        arc_length = -edge.shape.start!.distanceTo(pt, options)[0];
    } else {
        arc_length =
            is_vertex & Constants.END_VERTEX && edge.next && edge.next.arc_length === 0 ? 0 : edge.arc_length + len;
    }

    int_points.push({
        id: id,
        pt: pt,
        arc_length: arc_length,
        edge_before: edge,
        edge_after: undefined,
        face: edge.face,
        is_vertex: is_vertex
    });
}

/**
 * Fills the two sorted arrays of the intersections, see {@link getSortedArray}
 * @param intersections
 */
export function sortIntersections<E1 extends MultilineEdge, E2 extends MultilineEdge>(
    intersections: Intersections<E1, E2>
): void {
    // augment intersections with new sorted arrays
    intersections.int_points1_sorted = getSortedArray(intersections.int_points1);
    intersections.int_points2_sorted = getSortedArray(intersections.int_points2);
}

/**
 * Returns a copy of the array sorted by face, and by arc length within a face
 * @param int_points
 */
export function getSortedArray<E extends MultilineEdge>(int_points: IntersectionPoint<E>[]): IntersectionPoint<E>[] {
    const faceMap = new Map<Face | undefined, number>();
    let id = 0;
    // Create integer id's for faces
    for (const ip of int_points) {
        if (!faceMap.has(ip.face)) {
            faceMap.set(ip.face, id);
            id++;
        }
    }
    // Augment intersection points with face id's
    for (const ip of int_points) {
        ip.faceId = faceMap.get(ip.face);
    }
    // Clone and sort
    const int_points_sorted = int_points.slice().sort(compareFn);
    return int_points_sorted;
}

// faceId is set by getSortedArray() before the sort
function compareFn(ip1: IntersectionPoint<MultilineEdge>, ip2: IntersectionPoint<MultilineEdge>): number {
    // compare face id's
    if (ip1.faceId! < ip2.faceId!) {
        return -1;
    }
    if (ip1.faceId! > ip2.faceId!) {
        return 1;
    }
    // same face - compare arc_length
    if (ip1.arc_length < ip2.arc_length) {
        return -1;
    }
    if (ip1.arc_length > ip2.arc_length) {
        return 1;
    }
    return 0;
}

/**
 * Removes the intersections found more than once: pairs of points with the same edges before and after them on
 * both operands. Renumbers the points that are left; sort them again after that
 * @param intersections
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function filterDuplicatedIntersections<E1 extends MultilineEdge, E2 extends MultilineEdge>(
    intersections: Intersections<E1, E2>,
    options?: ToleranceOptions
): void {
    if (intersections.int_points1.length < 2) return;

    let do_squeeze = false;

    let int_point_ref1: IntersectionPoint<E1>;
    let int_point_ref2: IntersectionPoint<E2>;
    let int_point_cur1: IntersectionPoint<E1>;
    let int_point_cur2: IntersectionPoint<E2>;
    for (let i = 0; i < intersections.int_points1_sorted.length; i++) {
        if (intersections.int_points1_sorted[i].id === -1) continue;

        int_point_ref1 = intersections.int_points1_sorted[i];
        int_point_ref2 = intersections.int_points2[int_point_ref1.id];

        for (let j = i + 1; j < intersections.int_points1_sorted.length; j++) {
            int_point_cur1 = intersections.int_points1_sorted[j];
            if (!Utils.EQ(int_point_cur1.arc_length, int_point_ref1.arc_length, options)) {
                break;
            }
            if (int_point_cur1.id === -1) continue;
            int_point_cur2 = intersections.int_points2[int_point_cur1.id];
            if (int_point_cur2.id === -1) continue;
            if (
                int_point_cur1.edge_before === int_point_ref1.edge_before &&
                int_point_cur1.edge_after === int_point_ref1.edge_after &&
                int_point_cur2.edge_before === int_point_ref2.edge_before &&
                int_point_cur2.edge_after === int_point_ref2.edge_after
            ) {
                int_point_cur1.id = -1;
                /* to be deleted */
                int_point_cur2.id = -1;
                /* to be deleted */
                do_squeeze = true;
            }
        }
    }

    int_point_ref2 = intersections.int_points2_sorted[0];
    int_point_ref1 = intersections.int_points1[int_point_ref2.id];
    for (let i = 1; i < intersections.int_points2_sorted.length; i++) {
        const int_point_cur2 = intersections.int_points2_sorted[i];

        if (int_point_cur2.id === -1) continue;
        /* already deleted */

        if (
            int_point_ref2.id === -1 /* can't be reference if already deleted */ ||
            !Utils.EQ(int_point_cur2.arc_length, int_point_ref2.arc_length, options)
        ) {
            int_point_ref2 = int_point_cur2;
            int_point_ref1 = intersections.int_points1[int_point_ref2.id];
            continue;
        }

        const int_point_cur1 = intersections.int_points1[int_point_cur2.id];
        if (
            int_point_cur1.edge_before === int_point_ref1.edge_before &&
            int_point_cur1.edge_after === int_point_ref1.edge_after &&
            int_point_cur2.edge_before === int_point_ref2.edge_before &&
            int_point_cur2.edge_after === int_point_ref2.edge_after
        ) {
            int_point_cur1.id = -1;
            /* to be deleted */
            int_point_cur2.id = -1;
            /* to be deleted */
            do_squeeze = true;
        }
    }

    if (do_squeeze) {
        intersections.int_points1 = intersections.int_points1.filter(int_point => int_point.id >= 0);
        intersections.int_points2 = intersections.int_points2.filter(int_point => int_point.id >= 0);

        // update id's
        intersections.int_points1.forEach((int_point, index) => (int_point.id = index));
        intersections.int_points2.forEach((int_point, index) => (int_point.id = index));
    }
}

/**
 * Clears the inclusion flags of the edges next to the points, and marks their ends at the points as BOUNDARY
 * @param int_points
 */
export function initializeInclusionFlags(int_points: IntersectionPoint<MultilineEdge>[]): void {
    for (const int_point of int_points) {
        if (int_point.edge_before) {
            int_point.edge_before.bvStart = undefined;
            int_point.edge_before.bvEnd = undefined;
            int_point.edge_before.bv = undefined;
            int_point.edge_before.overlap = undefined;
        }

        if (int_point.edge_after) {
            int_point.edge_after.bvStart = undefined;
            int_point.edge_after.bvEnd = undefined;
            int_point.edge_after.bv = undefined;
            int_point.edge_after.overlap = undefined;
        }
    }

    for (const int_point of int_points) {
        if (int_point.edge_before) int_point.edge_before.bvEnd = Constants.BOUNDARY;
        if (int_point.edge_after) int_point.edge_after.bvStart = Constants.BOUNDARY;
    }
}

/**
 * Set the inclusion flag of an edge with respect to a polygon and return it.
 * The flag is one of INSIDE, OUTSIDE, BOUNDARY. It is cached in <code>edge.bv</code>; the flags of the
 * edge ends are cached in <code>edge.bvStart</code> and <code>edge.bvEnd</code>.
 * (1.x <code>Edge.setInclusion</code>.)
 * @param edge
 * @param polygon
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function setEdgeInclusion(
    edge: Edge<MultilineEdgeShape>,
    polygon: Polygon,
    options?: ToleranceOptions
): Inclusion {
    if (edge.bv !== undefined) return edge.bv;

    if (isLine(edge.shape) || isRay(edge.shape)) {
        edge.bv = Constants.OUTSIDE;
        return edge.bv;
    }

    // A segment or an arc (lines and rays returned above): both ends are set
    if (edge.bvStart === undefined) {
        edge.bvStart = ray_shoot(polygon, edge.start!, options);
    }
    if (edge.bvEnd === undefined) {
        edge.bvEnd = ray_shoot(polygon, edge.end!, options);
    }
    /* At least one end outside - the whole edge outside */
    if (edge.bvStart === Constants.OUTSIDE || edge.bvEnd == Constants.OUTSIDE) {
        edge.bv = Constants.OUTSIDE;
    }
    /* At least one end inside - the whole edge inside */
    else if (edge.bvStart === Constants.INSIDE || edge.bvEnd == Constants.INSIDE) {
        edge.bv = Constants.INSIDE;
    }
    /* Both are boundary - check the middle point */
    else {
        edge.bv = ray_shoot(polygon, edge.middle(), options);
    }
    return edge.bv;
}

/**
 * Set the overlap flag of two coincident boundary edges: OVERLAP_SAME or OVERLAP_OPPOSITE.
 * A flag already set by a previous chain is kept. (1.x <code>Edge.setOverlap</code>.)
 * @param edge1
 * @param edge2
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function setEdgeOverlap(
    edge1: Edge<MultilineEdgeShape>,
    edge2: Edge<MultilineEdgeShape>,
    options?: ToleranceOptions
): void {
    const flag = Edge.getOverlap(edge1.shape, edge2.shape, options);

    /* Do not update overlap flag if already set on previous chain */
    if (edge1.overlap === undefined) edge1.overlap = flag;
    if (edge2.overlap === undefined) edge2.overlap = flag;
}

/**
 * Sets the inclusion flag of every edge next to the points: INSIDE, OUTSIDE or BOUNDARY of the polygon
 * @param int_points
 * @param polygon - polygon to test the edges against, usually the other operand
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function calculateInclusionFlags(
    int_points: IntersectionPoint<MultilineEdge>[],
    polygon: Polygon,
    options?: ToleranceOptions
): void {
    for (const int_point of int_points) {
        if (int_point.edge_before) setEdgeInclusion(int_point.edge_before, polygon, options);
        if (int_point.edge_after) setEdgeInclusion(int_point.edge_after, polygon, options);
    }
}

/**
 * Finds the parts of the two boundaries that coincide and marks their edges OVERLAP_SAME or OVERLAP_OPPOSITE
 * @param intersections
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function setOverlappingFlags(intersections: Intersections<PolygonEdge>, options?: ToleranceOptions): void {
    // Keep the order along polygon1, but consider each pair of faces separately.
    // A contact with another face must not interrupt an overlapping boundary.
    const facePairs = new Map<
        Face | undefined,
        Map<Face | undefined, Array<[IntersectionPoint<PolygonEdge>, IntersectionPoint<PolygonEdge>]>>
    >();
    const matches: ChainMatch[] = [];
    for (const ip1 of intersections.int_points1_sorted) {
        const ip2 = intersections.int_points2[ip1.id];
        if (!facePairs.has(ip1.face)) facePairs.set(ip1.face, new Map());
        const otherFaces = facePairs.get(ip1.face)!;
        if (!otherFaces.has(ip2.face)) otherFaces.set(ip2.face, []);
        otherFaces.get(ip2.face)!.push([ip1, ip2]);
    }

    for (const otherFaces of facePairs.values()) {
        for (const points of otherFaces.values()) {
            const pools: Array<Array<[IntersectionPoint<PolygonEdge>, IntersectionPoint<PolygonEdge>]>> = [];
            for (const pair of points) {
                const previous = pools[pools.length - 1];
                if (
                    previous &&
                    previous[0][0].edge_before === pair[0].edge_before &&
                    previous[0][0].edge_after === pair[0].edge_after
                ) {
                    previous.push(pair);
                } else {
                    pools.push([pair]);
                }
            }
            for (let i = 0; i < pools.length; i++) {
                for (const [from1, from2] of pools[i]) {
                    for (const [to1, to2] of pools[(i + 1) % pools.length]) {
                        const chain1 = boundaryChain(from1.edge_after, to1.edge_before, undefined, undefined, options);
                        if (!chain1) continue;

                        const same = boundaryChain(
                            from2.edge_after,
                            to2.edge_before,
                            chain1[0].shape,
                            undefined,
                            options
                        );
                        if (same && matchingBoundaryChains(chain1, same, false, options)) {
                            matches.push({chain1, chain2: same, flag: Constants.OVERLAP_SAME});
                            continue;
                        }
                        const opposite = boundaryChain(
                            to2.edge_after,
                            from2.edge_before,
                            chain1[0].shape,
                            true,
                            options
                        );
                        if (opposite && matchingBoundaryChains(chain1, opposite, true, options)) {
                            matches.push({chain1, chain2: opposite, flag: Constants.OVERLAP_OPPOSITE});
                        }
                    }
                }
            }
        }
    }

    // A boundary shared by several faces can match in both directions. The
    // single overlap flag cannot represent that topology. Preserve one-to-one
    // handling on those faces rather than introducing additional chain removals.
    const edgeFlags = new Map<PolygonEdge, number>();
    for (const {chain1, chain2, flag} of matches) {
        for (const edge of [...chain1, ...chain2]) {
            edgeFlags.set(edge, (edgeFlags.get(edge) || 0) | flag);
        }
    }
    const ambiguousFaces = new Set<Face>();
    for (const [edge, flags] of edgeFlags) {
        if (flags === (Constants.OVERLAP_SAME | Constants.OVERLAP_OPPOSITE)) {
            ambiguousFaces.add(edge.face);
        }
    }
    for (const {chain1, chain2, flag} of matches) {
        if (
            (chain1.length > 1 || chain2.length > 1) &&
            (ambiguousFaces.has(chain1[0].face) || ambiguousFaces.has(chain2[0].face))
        )
            continue;
        markOverlappingChains(chain1, chain2, flag, options);
    }
}

function boundaryChain(
    first: PolygonEdge | undefined,
    last: PolygonEdge | undefined,
    referenceShape?: EdgeShape,
    reverse = false,
    options?: ToleranceOptions
): PolygonEdge[] | undefined {
    if (!first || !last || first.bv !== Constants.BOUNDARY || last.bv !== Constants.BOUNDARY) {
        return undefined;
    }
    // Reject a different outgoing path before walking the rest of the face.
    // In particular, opposite overlaps should not scan the complementary chain.
    if (referenceShape) {
        const candidate = reverse ? last.shape.reverse() : first.shape;
        const length = Math.min(referenceShape.length, candidate.length);
        if (
            length > 0 &&
            (!referenceShape.start.equalTo(candidate.start, options) ||
                !referenceShape.pointAtLength(length / 2)!.equalTo(candidate.pointAtLength(length / 2)!, options))
        ) {
            return undefined;
        }
    }
    const edges: PolygonEdge[] = [];
    let edge = first;
    do {
        if (edge.bv !== Constants.BOUNDARY) return undefined;
        edges.push(edge);
        if (edge === last) return edges;
        edge = edge.next;
    } while (edge && edge !== first);
    return undefined;
}

function matchingBoundaryChains(
    chain1: PolygonEdge[],
    chain2: PolygonEdge[],
    reverse: boolean,
    options?: ToleranceOptions
): boolean {
    const shapes1: EdgeShape[] = chain1.map(edge => edge.shape).filter(shape => shape.length > 0);
    const shapes2: EdgeShape[] = (
        reverse
            ? chain2
                  .slice()
                  .reverse()
                  .map(edge => edge.shape.reverse())
            : chain2.map(edge => edge.shape)
    ).filter(shape => shape.length > 0);
    let i = 0,
        j = 0;
    let shape1: EdgeShape | undefined = shapes1[i],
        shape2: EdgeShape | undefined = shapes2[j];

    // Compare matching portions without changing either polygon's edges. This
    // handles different subdivisions of segments and arcs, including full circles.
    while (shape1 && shape2) {
        // Coordinate-wise equality can hold even when lengths differ by more
        // than the tolerance. Accept that match before attempting a split.
        if (Edge.getOverlap(shape1, shape2, options) === Constants.OVERLAP_SAME) {
            shape1 = shapes1[++i];
            shape2 = shapes2[++j];
        } else if (Utils.EQ(shape1.length, shape2.length, options)) {
            return false;
        } else if (shape1.length < shape2.length) {
            if (!shape2.contains(shape1.end, options)) return false;
            const [prefix, remainder]: [EdgeShape | null, EdgeShape | null] = shape2.split(shape1.end, options);
            if (!prefix || !remainder || Edge.getOverlap(shape1, prefix, options) !== Constants.OVERLAP_SAME)
                return false;
            shape1 = shapes1[++i];
            shape2 = remainder;
        } else {
            if (!shape1.contains(shape2.end, options)) return false;
            const [prefix, remainder]: [EdgeShape | null, EdgeShape | null] = shape1.split(shape2.end, options);
            if (!prefix || !remainder || Edge.getOverlap(prefix, shape2, options) !== Constants.OVERLAP_SAME)
                return false;
            shape1 = remainder;
            shape2 = shapes2[++j];
        }
    }
    return !shape1 && !shape2;
}

function markOverlappingChains(
    chain1: PolygonEdge[],
    chain2: PolygonEdge[],
    flag: Overlap,
    options?: ToleranceOptions
): void {
    if (chain1.length === 1 && chain2.length === 1) {
        setEdgeOverlap(chain1[0], chain2[0], options);
        return;
    }
    // Removal still operates between all intersection points, so every edge in
    // the matched span needs the flag, including edges at unrelated contacts.
    for (const chain of [chain1, chain2]) {
        for (const edge of chain) {
            if (edge.overlap === undefined) edge.overlap = flag;
        }
    }
}

/**
 * Returns how many points, starting from a given one in a sorted array, are the same point with the same edges
 * @param int_points - sorted array of points
 * @param cur_int_point_num - index of the point to start from
 * @param cur_face - face of the point
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function intPointsPoolCount(
    int_points: IntersectionPoint<MultilineEdge>[],
    cur_int_point_num: number,
    cur_face: Face | undefined,
    options?: ToleranceOptions
): number {
    let int_point_next: IntersectionPoint<MultilineEdge>;

    let int_points_pool_num = 1;

    if (int_points.length === 1) return 1;

    const int_point_current = int_points[cur_int_point_num];

    for (let i = cur_int_point_num + 1; i < int_points.length; i++) {
        if (int_point_current.face !== cur_face) {
            /* next face started */
            break;
        }

        int_point_next = int_points[i];

        if (!(
            int_point_next.pt.equalTo(int_point_current.pt, options) &&
            int_point_next.edge_before === int_point_current.edge_before &&
            int_point_next.edge_after === int_point_current.edge_after
        )) {
            break; /* next point is different - break and exit */
        }

        int_points_pool_num++; /* duplicated intersection point - increase counter */
    }
    return int_points_pool_num;
}

/**
 * Splits the edges of a polygon or of a multiline at the intersection points, adding a vertex at each of them,
 * and sets <code>edge_before</code> and <code>edge_after</code> of the points
 * @param polygon - polygon or multiline to split, it is changed
 * @param int_points - sorted intersection points on its edges
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function splitByIntersections(
    polygon: Polygon,
    int_points: IntersectionPoint<PolygonEdge>[] | undefined,
    options?: ToleranceOptions
): void;
/**
 * Splits the edges of a polygon or of a multiline at the intersection points, adding a vertex at each of them,
 * and sets <code>edge_before</code> and <code>edge_after</code> of the points
 * @param polygon - polygon or multiline to split, it is changed
 * @param int_points - sorted intersection points on its edges
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function splitByIntersections(
    polygon: Multiline,
    int_points: IntersectionPoint[] | undefined,
    options?: ToleranceOptions
): void;
export function splitByIntersections(
    polygon: Polygon | Multiline,
    int_points: IntersectionPoint[] | undefined,
    options?: ToleranceOptions
): void {
    if (!int_points) return;
    for (const int_point of int_points) {
        // Every point refers to its edge until the split
        const edge = edgeBefore(int_point);

        // recalculate vertex flag: it may be changed after previous split
        // The origin of the leading ray of a multiline is the end of the edge, not its start
        const leadingRay = isLeadingRay(edge);
        const edgeStart = leadingRay ? undefined : edge.shape.start;
        const edgeEnd = leadingRay ? edge.shape.start : edge.shape.end;
        int_point.is_vertex = Constants.NOT_VERTEX;
        if (edgeStart && edgeStart.equalTo(int_point.pt, options)) {
            int_point.is_vertex |= Constants.START_VERTEX;
        }
        if (edgeEnd && edgeEnd.equalTo(int_point.pt, options)) {
            int_point.is_vertex |= Constants.END_VERTEX;
        }

        if (int_point.is_vertex & Constants.START_VERTEX) {
            // nothing to split
            int_point.edge_before = edge.prev;
            if (edge.prev) {
                int_point.is_vertex = Constants.END_VERTEX; // polygon
            }
            continue;
        }
        if (int_point.is_vertex & Constants.END_VERTEX) {
            // nothing to split
            continue;
        }

        const newEdge = (polygon as VertexContainer).addVertex(int_point.pt, edge, options);
        int_point.edge_before = newEdge;
    }

    for (const int_point of int_points) {
        if (int_point.edge_before) {
            int_point.edge_after = int_point.edge_before.next;
        } else {
            if (isMultiline(polygon) && int_point.is_vertex & Constants.START_VERTEX) {
                int_point.edge_after = polygon.first;
            }
        }
    }
}

/**
 * Links a chain of edges between two intersection points: after the edge that ends at the first one and before
 * the edge that starts at the second one
 * @param int_point1
 * @param int_point2
 * @param new_edges - edges already linked to each other
 */
export function insertBetweenIntPoints(
    int_point1: IntersectionPoint<PolygonEdge>,
    int_point2: IntersectionPoint<PolygonEdge>,
    new_edges: PolygonEdge[]
): void {
    const edge_before = edgeBefore(int_point1);
    const edge_after = edgeAfter(int_point2);
    const len = new_edges.length;
    edge_before.next = new_edges[0];
    new_edges[0].prev = edge_before;

    new_edges[len - 1].next = edge_after;
    edge_after.prev = new_edges[len - 1];
}
