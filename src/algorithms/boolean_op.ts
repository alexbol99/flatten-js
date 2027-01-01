/**
 * Boolean operations on polygons: <code>unify</code>, <code>subtract</code>, <code>intersect</code>, and the
 * clipping of a boundary with <code>innerClip</code> and <code>outerClip</code>. The operands are not changed.
 * Both must be valid polygons whose outer faces have the same orientation.
 * @module
 */
import {Polygon} from '../shapes/polygon';
import {isArc, isSegment} from '../utils/kind';
import {Errors} from '../utils/errors';
import {reject1xShapes} from '../utils/legacy';
import * as Constants from '../utils/constants';
import LinkedList from '../data_structures/linked_list';
import {
    addToIntPoints,
    sortIntersections,
    filterDuplicatedIntersections,
    initializeInclusionFlags,
    calculateInclusionFlags,
    setOverlappingFlags,
    intPointsPoolCount,
    splitByIntersections,
    edgeBefore,
    edgeAfter,
    setEdgeInclusion
} from '../data_structures/smart_intersections';
import {EQ, getTolerance, searchMargin} from '../utils/utils';
import {hasDifferentOuterOrientations, haveOppositeOrientation} from './orientation';
import type {Arc} from '../shapes/arc';
import type {EdgeShape, PolygonEdge} from '../shapes/edge';
import type {Face} from '../shapes/face';
import type {Point} from '../shapes/point';
import type {Inclusion, Orientation} from '../utils/constants';
import type {IntersectionPoint, Intersections, ToleranceOptions} from '../types';

/** Intersection point on a polygon edge */
type PolygonIntersectionPoint = IntersectionPoint<PolygonEdge>;
/** Intersection points of two polygons */
type PolygonIntersections = Intersections<PolygonEdge>;

const {INSIDE, OUTSIDE, BOUNDARY, OVERLAP_SAME, OVERLAP_OPPOSITE} = Constants;
const {START_VERTEX, END_VERTEX} = Constants;

/** @internal */
export const BOOLEAN_UNION = 1;
/** @internal */
export const BOOLEAN_INTERSECT = 2;
/** @internal */
export const BOOLEAN_SUBTRACT = 3;

/**
 * BOOLEAN_UNION, BOOLEAN_INTERSECT or BOOLEAN_SUBTRACT
 * @internal
 */
export type BooleanOperation = typeof BOOLEAN_UNION | typeof BOOLEAN_INTERSECT | typeof BOOLEAN_SUBTRACT;

/**
 * Unify two polygons and returns new polygon. <br/>
 * Point belongs to the resulted polygon if it belongs to the first OR to the second polygon
 * @param polygon1 - first operand
 * @param polygon2 - second operand
 * @param options - comparison options, see {@link ToleranceOptions}
 * @throws {Error} {@link Errors.OPPOSITE_POLYGON_ORIENTATION} when outer faces of the operands are wound in opposite directions
 * @throws {Error} {@link Errors.DIFFERENT_FACE_ORIENTATION} when outer faces of one operand are wound in different directions
 *
 * @example
 * import {BooleanOperations, Polygon} from '@flatten-js/core';
 *
 * const a = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
 * const b = new Polygon([[5, 5], [15, 5], [15, 15], [5, 15]]);
 *
 * const {unify} = BooleanOperations;
 * unify(a, b).area(); // => 175
 */
export function unify(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): Polygon {
    checkOperands(polygon1, polygon2, options);
    const [res_poly] = booleanOpBinary(polygon1, polygon2, BOOLEAN_UNION, true, options);
    return res_poly;
}

/**
 * Subtract second polygon from the first and returns new polygon
 * Point belongs to the resulted polygon if it belongs to the first polygon AND NOT to the second polygon
 * @param polygon1 - first operand
 * @param polygon2 - second operand
 * @param options - comparison options, see {@link ToleranceOptions}
 * @throws {Error} {@link Errors.OPPOSITE_POLYGON_ORIENTATION} when outer faces of the operands are wound in opposite directions
 * @throws {Error} {@link Errors.DIFFERENT_FACE_ORIENTATION} when outer faces of one operand are wound in different directions
 *
 * @example
 * import {BooleanOperations, Polygon} from '@flatten-js/core';
 *
 * const a = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
 * const b = new Polygon([[5, 5], [15, 5], [15, 15], [5, 15]]);
 *
 * const {subtract} = BooleanOperations;
 * subtract(a, b).area(); // => 75
 */
export function subtract(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): Polygon {
    checkOperands(polygon1, polygon2, options);
    const polygon2_tmp = polygon2.clone();
    const polygon2_reversed = polygon2_tmp.reverse();
    const [res_poly] = booleanOpBinary(polygon1, polygon2_reversed, BOOLEAN_SUBTRACT, true, options);
    return res_poly;
}

/**
 * Intersect two polygons and returns new polygon
 * Point belongs to the resulted polygon is it belongs to the first AND to the second polygon
 * @param polygon1 - first operand
 * @param polygon2 - second operand
 * @param options - comparison options, see {@link ToleranceOptions}
 * @throws {Error} {@link Errors.OPPOSITE_POLYGON_ORIENTATION} when outer faces of the operands are wound in opposite directions
 * @throws {Error} {@link Errors.DIFFERENT_FACE_ORIENTATION} when outer faces of one operand are wound in different directions
 *
 * @example
 * import {BooleanOperations, Polygon} from '@flatten-js/core';
 *
 * const a = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
 * const b = new Polygon([[5, 5], [15, 5], [15, 15], [5, 15]]);
 *
 * const {intersect} = BooleanOperations;
 * intersect(a, b).area(); // => 25
 */
export function intersect(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): Polygon {
    checkOperands(polygon1, polygon2, options);
    const [res_poly] = booleanOpBinary(polygon1, polygon2, BOOLEAN_INTERSECT, true, options);
    return res_poly;
}

/**
 * Returns boundary of intersection between two polygons as two arrays of shapes (Segments/Arcs) <br/>
 * The first array are shapes from the first polygon, the second array are shapes from the second
 * @param polygon1 - first operand
 * @param polygon2 - second operand
 * @param options - comparison options, see {@link ToleranceOptions}
 * @throws {Error} {@link Errors.OPPOSITE_POLYGON_ORIENTATION} when outer faces of the operands are wound in opposite directions
 * @throws {Error} {@link Errors.DIFFERENT_FACE_ORIENTATION} when outer faces of one operand are wound in different directions
 *
 * @example
 * import {BooleanOperations, Polygon} from '@flatten-js/core';
 *
 * const a = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
 * const b = new Polygon([[5, 5], [15, 5], [15, 15], [5, 15]]);
 *
 * const {innerClip} = BooleanOperations;
 * const [ofA, ofB] = innerClip(a, b);
 * ofA.length; // => 2
 * ofB.length; // => 2
 */
export function innerClip(
    polygon1: Polygon,
    polygon2: Polygon,
    options?: ToleranceOptions
): [EdgeShape[], EdgeShape[]] {
    checkOperands(polygon1, polygon2, options);
    const [res_poly, wrk_poly] = booleanOpBinary(polygon1, polygon2, BOOLEAN_INTERSECT, false, options);

    let clip_shapes1: EdgeShape[] = [];
    for (const face of res_poly.faces) {
        clip_shapes1 = [...clip_shapes1, ...[...face.edges].map(edge => edge.shape)];
    }
    let clip_shapes2: EdgeShape[] = [];
    for (const face of wrk_poly.faces) {
        clip_shapes2 = [...clip_shapes2, ...[...face.edges].map(edge => edge.shape)];
    }
    return [clip_shapes1, clip_shapes2];
}

/**
 * Returns boundary of subtraction of the second polygon from first polygon as array of shapes
 * @param polygon1 - first operand
 * @param polygon2 - second operand
 * @param options - comparison options, see {@link ToleranceOptions}
 * @throws {Error} {@link Errors.OPPOSITE_POLYGON_ORIENTATION} when outer faces of the operands are wound in opposite directions
 * @throws {Error} {@link Errors.DIFFERENT_FACE_ORIENTATION} when outer faces of one operand are wound in different directions
 *
 * @example
 * import {BooleanOperations, Polygon} from '@flatten-js/core';
 *
 * const a = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
 * const b = new Polygon([[5, 5], [15, 5], [15, 15], [5, 15]]);
 *
 * const {outerClip} = BooleanOperations;
 * outerClip(a, b).length; // => 4
 */
export function outerClip(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): EdgeShape[] {
    checkOperands(polygon1, polygon2, options);
    const [res_poly] = booleanOpBinary(polygon1, polygon2, BOOLEAN_SUBTRACT, false, options);

    let clip_shapes1: EdgeShape[] = [];
    for (const face of res_poly.faces) {
        clip_shapes1 = [...clip_shapes1, ...[...face.edges].map(edge => edge.shape)];
    }

    return clip_shapes1;
}

/**
 * Returns intersection points between boundaries of two polygons as two array of points <br/>
 * Points in the first array belong to first polygon, points from the second - to the second.
 * Points in each array are ordered according to the direction of the correspondent polygon
 * @param polygon1 - first operand
 * @param polygon2 - second operand
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function calculateIntersections(
    polygon1: Polygon,
    polygon2: Polygon,
    options?: ToleranceOptions
): [Point[], Point[]] {
    reject1xShapes(polygon1, polygon2);
    const res_poly = polygon1.clone();
    const wrk_poly = polygon2.clone();

    // get intersection points
    const intersections = getIntersections(res_poly, wrk_poly, options);

    // sort intersection points
    sortIntersections(intersections);

    // split by intersection points
    splitByIntersections(res_poly, intersections.int_points1_sorted, options);
    splitByIntersections(wrk_poly, intersections.int_points2_sorted, options);

    // filter duplicated intersection points
    filterDuplicatedIntersections(intersections, options);

    // sort intersection points again after filtering
    sortIntersections(intersections);

    const ip_sorted1 = intersections.int_points1_sorted.map(int_point => int_point.pt);
    const ip_sorted2 = intersections.int_points2_sorted.map(int_point => int_point.pt);
    return [ip_sorted1, ip_sorted2];
}

/**
 * Boolean operations follow the edges of both polygons in the same direction, so operands with opposite
 * orientation, or an operand whose own islands differ, would silently give a wrong result (issue #295). The operands are never reversed here:
 * orientation is the responsibility of the caller.
 * @param options - comparison options, see {@link ToleranceOptions}
 */
function checkOperands(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): void {
    reject1xShapes(polygon1, polygon2);
    if (hasDifferentOuterOrientations(polygon1, options) || hasDifferentOuterOrientations(polygon2, options)) {
        throw Errors.DIFFERENT_FACE_ORIENTATION;
    }
    if (haveOppositeOrientation(polygon1, polygon2, options)) throw Errors.OPPOSITE_POLYGON_ORIENTATION;
}

function filterNotRelevantEdges(
    res_poly: Polygon,
    wrk_poly: Polygon,
    intersections: PolygonIntersections,
    op: BooleanOperation,
    options?: ToleranceOptions
): void {
    // keep not intersected faces for further remove and merge
    const notIntersectedFacesRes = getNotIntersectedFaces(res_poly, intersections.int_points1);
    const notIntersectedFacesWrk = getNotIntersectedFaces(wrk_poly, intersections.int_points2);

    // calculate inclusion flag for not intersected faces
    calcInclusionForNotIntersectedFaces(notIntersectedFacesRes, wrk_poly, options);
    calcInclusionForNotIntersectedFaces(notIntersectedFacesWrk, res_poly, options);

    // initialize inclusion flags for edges incident to intersections
    initializeInclusionFlags(intersections.int_points1);
    initializeInclusionFlags(intersections.int_points2);

    // calculate inclusion flags only for edges incident to intersections
    calculateInclusionFlags(intersections.int_points1, wrk_poly, options);
    calculateInclusionFlags(intersections.int_points2, res_poly, options);

    // fix boundary conflicts
    while (
        fixBoundaryConflicts(
            res_poly,
            wrk_poly,
            intersections.int_points1,
            intersections.int_points1_sorted,
            intersections.int_points2,
            intersections,
            options
        )
    );
    // while (fixBoundaryConflicts(wrk_poly, res_poly, intersections.int_points2, intersections.int_points2_sorted, intersections.int_points1, intersections));

    // Set overlapping flags for boundary chains: SAME or OPPOSITE
    setOverlappingFlags(intersections, options);

    // remove not relevant chains between intersection points
    removeNotRelevantChains(res_poly, op, intersections.int_points1_sorted, true, options);
    removeNotRelevantChains(wrk_poly, op, intersections.int_points2_sorted, false, options);

    // remove not relevant not intersected faces from res_polygon and wrk_polygon
    // if op == UNION, remove faces that are included in wrk_polygon without intersection
    // if op == INTERSECT, remove faces that are not included into wrk_polygon
    removeNotRelevantNotIntersectedFaces(res_poly, notIntersectedFacesRes, op, true);
    removeNotRelevantNotIntersectedFaces(wrk_poly, notIntersectedFacesWrk, op, false);
}

function swapLinksAndRestore(
    res_poly: Polygon,
    wrk_poly: Polygon,
    intersections: PolygonIntersections,
    op: BooleanOperation,
    options?: ToleranceOptions
): void {
    // add edges of wrk_poly into the edge container of res_poly
    copyWrkToRes(res_poly, wrk_poly, op, intersections.int_points2);

    // swap links from res_poly to wrk_poly and vice versa
    swapLinks(res_poly, wrk_poly, intersections, options);

    // remove old faces
    removeOldFaces(res_poly, intersections.int_points1);
    removeOldFaces(wrk_poly, intersections.int_points2);

    // restore faces
    restoreFaces(res_poly, intersections.int_points1, intersections.int_points2);
    restoreFaces(res_poly, intersections.int_points2, intersections.int_points1);

    removeDetachedEdges(res_poly);
    removeDetachedEdges(wrk_poly);
}

function booleanOpBinary(
    polygon1: Polygon,
    polygon2: Polygon,
    op: BooleanOperation,
    restore: boolean,
    options?: ToleranceOptions
): [Polygon, Polygon] {
    const res_poly = polygon1.clone();
    const wrk_poly = polygon2.clone();

    // Internal seams between adjacent faces are not boundaries of the operand.
    // Remove them before collecting intersections with the other polygon.
    mergeAdjacentFaces(res_poly, options);
    mergeAdjacentFaces(wrk_poly, options);

    // get intersection points
    const intersections = getIntersections(res_poly, wrk_poly, options);

    // sort intersection points
    sortIntersections(intersections);

    // split by intersection points
    splitByIntersections(res_poly, intersections.int_points1_sorted, options);
    splitByIntersections(wrk_poly, intersections.int_points2_sorted, options);

    // filter duplicated intersection points
    filterDuplicatedIntersections(intersections, options);

    // sort intersection points again after filtering
    sortIntersections(intersections);

    // calculate inclusion and remove not relevant edges
    filterNotRelevantEdges(res_poly, wrk_poly, intersections, op, options);

    if (restore) {
        swapLinksAndRestore(res_poly, wrk_poly, intersections, op, options);
    }

    return [res_poly, wrk_poly];
}

function mergeAdjacentFaces(polygon: Polygon, options?: ToleranceOptions): void {
    let pair: [Face, Face] | undefined;
    while ((pair = findAdjacentFaces(polygon, options))) {
        const [face1, face2] = pair;
        // Each temporary operand has one face, so this cannot recursively merge
        // faces. Union removes the shared edge and joins the remaining boundaries.
        const merged = unify(new Polygon(face1.shapes), new Polygon(face2.shapes), options);
        polygon.deleteFace(face1);
        polygon.deleteFace(face2);
        for (const face of merged.faces) polygon.addFace(face.shapes);
    }
}

function findAdjacentFaces(polygon: Polygon, options?: ToleranceOptions): [Face, Face] | undefined {
    if (polygon.faces.size < 2) return undefined;
    const visited = new Set<PolygonEdge>();
    // Face.orientation() caches its result only for the library tolerance
    const orientations = new Map<Face, Orientation>();
    const orientationOf = (face: Face): Orientation => {
        let orientation = orientations.get(face);
        if (orientation === undefined) {
            orientation = face.orientation(options);
            orientations.set(face, orientation);
        }
        return orientation;
    };
    for (const edge of polygon.edges) {
        visited.add(edge);
        // Extend by the tolerance so that a seam whose edges differ by rounding noise is found (issue #207)
        for (const other of polygon.edges.search(edge.box.extend(searchMargin(options)))) {
            if (visited.has(other) || edge.face === other.face) continue;
            const orientation = orientationOf(edge.face);
            if (orientation === Constants.ORIENTATION.NOT_ORIENTABLE || orientation !== orientationOf(other.face))
                continue;
            if (oppositeBoundaryOverlap(edge.shape, other.shape, options)) return [edge.face, other.face];
        }
    }
    return undefined;
}

function oppositeBoundaryOverlap(shape1: EdgeShape, shape2: EdgeShape, options?: ToleranceOptions): boolean {
    if (isSegment(shape1) && isSegment(shape2)) {
        const points = shape1.intersect(shape2, options);
        return (
            points.length === 2 &&
            !points[0].equalTo(points[1], options) &&
            shape1.tangentInStart().dot(shape2.tangentInStart()) < 0
        );
    }
    if (
        isArc(shape1) &&
        isArc(shape2) &&
        shape1.counterClockwise !== shape2.counterClockwise &&
        shape1.pc.equalTo(shape2.pc, options) &&
        EQ(shape1.r, shape2.r, options)
    ) {
        const inside = (point: Point, shape: Arc) =>
            shape.contains(point, options) &&
            !point.equalTo(shape.start, options) &&
            !point.equalTo(shape.end, options);
        return (
            [shape1.start, shape1.end, shape1.middle()].some(point => inside(point, shape2)) ||
            [shape2.start, shape2.end, shape2.middle()].some(point => inside(point, shape1))
        );
    }
    return false;
}

function getIntersections(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): PolygonIntersections {
    // The sorted arrays are added by sortIntersections()
    const intersections = {
        int_points1: [],
        int_points2: []
    } as unknown as PolygonIntersections;

    // calculate intersections
    for (const edge1 of polygon1.edges) {
        // Request edges of polygon2 in the box of edge1, extended by the tolerance:
        // box search is exact, and an axis-aligned edge has a flat box, so edges that
        // coincide within DP_TOL would otherwise never be compared (issue #207)
        const resp = polygon2.edges.search(edge1.box.extend(searchMargin(options)));

        // for each edge2 in response
        for (const edge2 of resp) {
            // calculate intersections between edge1 and edge2
            const ip = edge1.shape.intersect(edge2.shape, options);

            // for each intersection point
            for (const pt of ip) {
                addToIntPoints(edge1, pt, intersections.int_points1, options);
                addToIntPoints(edge2, pt, intersections.int_points2, options);
            }
        }
    }
    return intersections;
}

function getNotIntersectedFaces(poly: Polygon, int_points: PolygonIntersectionPoint[]): Face[] {
    const notIntersected: Face[] = [];
    for (const face of poly.faces) {
        if (!int_points.find(ip => ip.face === face)) {
            notIntersected.push(face);
        }
    }
    return notIntersected;
}

function calcInclusionForNotIntersectedFaces(
    notIntersectedFaces: Face[],
    poly2: Polygon,
    options?: ToleranceOptions
): void {
    for (const face of notIntersectedFaces) {
        face.first.bv = face.first.bvStart = face.first.bvEnd = undefined;
        setEdgeInclusion(face.first, poly2, options);
    }
}

function fixBoundaryConflicts(
    poly1: Polygon,
    poly2: Polygon,
    int_points1: PolygonIntersectionPoint[],
    int_points1_sorted: PolygonIntersectionPoint[],
    int_points2: PolygonIntersectionPoint[],
    intersections: PolygonIntersections,
    options?: ToleranceOptions
): boolean {
    let cur_face: Face | undefined;
    // Set in the first iteration: the face of the first point differs from undefined
    let first_int_point_in_face_id!: number;
    let next_int_point1: PolygonIntersectionPoint | null;
    const num_int_points = int_points1_sorted.length;
    let iterate_more = false;

    for (let i = 0; i < num_int_points; i++) {
        const cur_int_point1 = int_points1_sorted[i];

        // Find boundary chain in the polygon1
        if (cur_int_point1.face !== cur_face) {
            // next chain started
            first_int_point_in_face_id = i; // cur_int_point1;
            cur_face = cur_int_point1.face;
        }

        // Skip duplicated points with same <x,y> in "cur_int_point1" pool
        const int_points_cur_pool_start = i;
        const int_points_cur_pool_num = intPointsPoolCount(int_points1_sorted, i, cur_face, options);
        let next_int_point_id: number;
        if (
            int_points_cur_pool_start + int_points_cur_pool_num < num_int_points &&
            int_points1_sorted[int_points_cur_pool_start + int_points_cur_pool_num].face === cur_face
        ) {
            next_int_point_id = int_points_cur_pool_start + int_points_cur_pool_num;
        } else {
            // get first point from the same face
            next_int_point_id = first_int_point_in_face_id;
        }

        // From all points with same ,x,y. in 'next_int_point1' pool choose one that
        // has same face both in res_poly and in wrk_poly
        const int_points_next_pool_num = intPointsPoolCount(int_points1_sorted, next_int_point_id, cur_face, options);
        next_int_point1 = null;
        for (let j = next_int_point_id; j < next_int_point_id + int_points_next_pool_num; j++) {
            const next_int_point1_tmp = int_points1_sorted[j];
            if (
                next_int_point1_tmp.face === cur_face &&
                int_points2[next_int_point1_tmp.id].face === int_points2[cur_int_point1.id].face
            ) {
                next_int_point1 = next_int_point1_tmp;
                break;
            }
        }
        if (next_int_point1 === null) continue;

        // Chains are not removed yet: every point has both edges
        const edge_from1 = edgeAfter(cur_int_point1);
        const edge_to1 = edgeBefore(next_int_point1);

        // Case #1. One of the ends is not boundary - probably tiny edge wrongly marked as boundary
        if (edge_from1.bv === BOUNDARY && edge_to1.bv != BOUNDARY) {
            edge_from1.bv = edge_to1.bv;
            continue;
        }

        if (edge_from1.bv != BOUNDARY && edge_to1.bv === BOUNDARY) {
            edge_to1.bv = edge_from1.bv;
            continue;
        }

        // Set up all boundary values for middle edges. Need for cases 2 and 3
        if (
            (edge_from1.bv === BOUNDARY && edge_to1.bv === BOUNDARY && edge_from1 != edge_to1) ||
            (edge_from1.bv === INSIDE && edge_to1.bv === OUTSIDE) ||
            (edge_from1.bv === OUTSIDE && edge_to1.bv === INSIDE)
        ) {
            let edge_tmp = edge_from1.next;
            while (edge_tmp != edge_to1) {
                edge_tmp.bvStart = undefined;
                edge_tmp.bvEnd = undefined;
                edge_tmp.bv = undefined;
                setEdgeInclusion(edge_tmp, poly2, options);
                edge_tmp = edge_tmp.next;
            }
        }

        // Case #2. Both of the ends boundary. Check all the edges in the middle
        // If some edges in the middle are not boundary then update bv of 'from' and 'to' edges
        if (edge_from1.bv === BOUNDARY && edge_to1.bv === BOUNDARY && edge_from1 != edge_to1) {
            let edge_tmp = edge_from1.next;
            let new_bv: Inclusion | undefined;
            while (edge_tmp != edge_to1) {
                if (edge_tmp.bv != BOUNDARY) {
                    if (new_bv === undefined) {
                        // first not boundary edge between from and to
                        new_bv = edge_tmp.bv;
                    } else {
                        // another not boundary edge between from and to
                        if (edge_tmp.bv != new_bv) {
                            // and it has different bv - can't resolve conflict
                            throw Errors.UNRESOLVED_BOUNDARY_CONFLICT;
                        }
                    }
                }
                edge_tmp = edge_tmp.next;
            }

            if (new_bv != undefined) {
                edge_from1.bv = new_bv;
                edge_to1.bv = new_bv;
            }
            continue; // all middle edges are boundary, proceed with this
        }

        // Case 3. One of the ends is inner, another is outer
        if (
            (edge_from1.bv === INSIDE && edge_to1.bv === OUTSIDE) ||
            (edge_from1.bv === OUTSIDE && edge_to1.bv === INSIDE)
        ) {
            let edge_tmp = edge_from1;
            // Find missing intersection point
            while (edge_tmp != edge_to1) {
                if (edge_tmp.bvStart === edge_from1.bv && edge_tmp.bvEnd === edge_to1.bv) {
                    const [dist, segment] = edge_tmp.shape.distanceTo(poly2, options);
                    if (dist < 10 * getTolerance(options)) {
                        // it should be very close
                        // let pt = edge_tmp.end;
                        // add to the list of intersections of poly1
                        addToIntPoints(edge_tmp, segment.ps, int_points1, options);

                        // split edge_tmp in poly1 if need
                        const int_point1 = int_points1[int_points1.length - 1];
                        if (int_point1.is_vertex & START_VERTEX) {
                            // nothing to split
                            int_point1.edge_after = edge_tmp;
                            int_point1.edge_before = edge_tmp.prev;
                            edge_tmp.bvStart = BOUNDARY;
                            edge_tmp.bv = undefined;
                            setEdgeInclusion(edge_tmp, poly2, options);
                        } else if (int_point1.is_vertex & END_VERTEX) {
                            // nothing to split
                            int_point1.edge_after = edge_tmp.next;
                            edge_tmp.bvEnd = BOUNDARY;
                            edge_tmp.bv = undefined;
                            setEdgeInclusion(edge_tmp, poly2, options);
                        } else {
                            // split edge here
                            const newEdge1 = poly2.addVertex(int_point1.pt, edge_tmp, options);
                            int_point1.edge_before = newEdge1;
                            int_point1.edge_after = newEdge1.next;

                            setEdgeInclusion(newEdge1, poly2, options);

                            newEdge1.next.bvStart = BOUNDARY;
                            newEdge1.next.bvEnd = undefined;
                            newEdge1.next.bv = undefined;
                            setEdgeInclusion(newEdge1.next, poly2, options);
                        }

                        // add to the list of intersections of poly2
                        // segment.pe is the closest point of poly2, so it lies on one of its edges
                        const edge2 = poly2.findEdgeByPoint(segment.pe, options)!;
                        addToIntPoints(edge2, segment.pe, int_points2, options);
                        // split edge2 in poly2 if need
                        const int_point2 = int_points2[int_points2.length - 1];
                        if (int_point2.is_vertex & START_VERTEX) {
                            // nothing to split
                            int_point2.edge_after = edge2;
                            int_point2.edge_before = edge2.prev;
                        } else if (int_point2.is_vertex & END_VERTEX) {
                            // nothing to split
                            int_point2.edge_after = edge2.next;
                        } else {
                            // split edge here
                            // first locate int_points that may refer to edge2 as edge.after
                            // let int_point2_edge_before = int_points2.find( int_point => int_point.edge_before === edge2)
                            const int_point2_edge_after = int_points2.find(int_point => int_point.edge_after === edge2);

                            const newEdge2 = poly2.addVertex(int_point2.pt, edge2, options);
                            int_point2.edge_before = newEdge2;
                            int_point2.edge_after = newEdge2.next;

                            if (int_point2_edge_after) int_point2_edge_after.edge_after = newEdge2;

                            newEdge2.bvStart = undefined;
                            newEdge2.bvEnd = BOUNDARY;
                            newEdge2.bv = undefined;
                            setEdgeInclusion(newEdge2, poly1, options);

                            newEdge2.next.bvStart = BOUNDARY;
                            newEdge2.next.bvEnd = undefined;
                            newEdge2.next.bv = undefined;
                            setEdgeInclusion(newEdge2.next, poly1, options);
                        }

                        sortIntersections(intersections);

                        iterate_more = true;
                        break;
                    }
                }
                edge_tmp = edge_tmp.next;
            }

            // we changed intersections inside loop, have to exit and repair again
            if (iterate_more) break;

            throw Errors.UNRESOLVED_BOUNDARY_CONFLICT;
        }
    }

    return iterate_more;
}

/** @internal */
export function removeNotRelevantChains(
    polygon: Polygon,
    op: BooleanOperation,
    int_points: PolygonIntersectionPoint[] | undefined,
    is_res_polygon: boolean,
    options?: ToleranceOptions
): void {
    if (!int_points) return;
    let cur_face: Face | undefined = undefined;
    // Set in the first iteration: the face of the first point differs from undefined
    let first_int_point_in_face_num!: number;
    let int_point_current: PolygonIntersectionPoint;
    let int_point_next: PolygonIntersectionPoint;

    for (let i = 0; i < int_points.length; i++) {
        int_point_current = int_points[i];

        if (int_point_current.face !== cur_face) {
            // next face started
            first_int_point_in_face_num = i;
            cur_face = int_point_current.face;
        }

        if (cur_face!.isEmpty())
            // ??
            continue;

        // Get next int point from the same face that current

        // Count how many duplicated points with same <x,y> in "points from" pool ?
        const int_points_from_pull_start = i;
        const int_points_from_pull_num = intPointsPoolCount(int_points, i, cur_face, options);
        let next_int_point_num: number;
        if (
            int_points_from_pull_start + int_points_from_pull_num < int_points.length &&
            int_points[int_points_from_pull_start + int_points_from_pull_num].face === int_point_current.face
        ) {
            next_int_point_num = int_points_from_pull_start + int_points_from_pull_num;
        } else {
            // get first point from the same face
            next_int_point_num = first_int_point_in_face_num;
        }
        int_point_next = int_points[next_int_point_num];

        /* Count how many duplicated points with same <x,y> in "points to" pull ? */
        const int_points_to_pull_start = next_int_point_num;
        const int_points_to_pull_num = intPointsPoolCount(int_points, int_points_to_pull_start, cur_face, options);

        const edge_from = edgeAfter(int_point_current);
        const edge_to = edgeBefore(int_point_next);

        if (
            (edge_from.bv === INSIDE && edge_to.bv === INSIDE && op === BOOLEAN_UNION) ||
            (edge_from.bv === OUTSIDE && edge_to.bv === OUTSIDE && op === BOOLEAN_INTERSECT) ||
            ((edge_from.bv === OUTSIDE || edge_to.bv === OUTSIDE) && op === BOOLEAN_SUBTRACT && !is_res_polygon) ||
            ((edge_from.bv === INSIDE || edge_to.bv === INSIDE) && op === BOOLEAN_SUBTRACT && is_res_polygon) ||
            (edge_from.bv === BOUNDARY &&
                edge_to.bv === BOUNDARY &&
                edge_from.overlap! & OVERLAP_SAME &&
                is_res_polygon) ||
            (edge_from.bv === BOUNDARY && edge_to.bv === BOUNDARY && edge_from.overlap! & OVERLAP_OPPOSITE)
        ) {
            polygon.removeChain(cur_face!, edge_from, edge_to);

            /* update all points in "points from" pull */
            for (let k = int_points_from_pull_start; k < int_points_from_pull_start + int_points_from_pull_num; k++) {
                int_points[k].edge_after = undefined;
            }

            /* update all points in "points to" pull */
            for (let k = int_points_to_pull_start; k < int_points_to_pull_start + int_points_to_pull_num; k++) {
                int_points[k].edge_before = undefined;
            }
        }

        /* skip to the last point in "points from" group */
        i += int_points_from_pull_num - 1;
    }
}

function copyWrkToRes(
    res_polygon: Polygon,
    wrk_polygon: Polygon,
    op: BooleanOperation,
    int_points: PolygonIntersectionPoint[]
): void {
    for (const face of wrk_polygon.faces) {
        for (const edge of face) {
            res_polygon.edges.add(edge);
        }
        // If union - add face from wrk_polygon that is not intersected with res_polygon
        if (
            /*(op === BOOLEAN_UNION || op == BOOLEAN_SUBTRACT) &&*/
            int_points.find(ip => ip.face === face) === undefined
        ) {
            res_polygon.addFace(face.first, face.last);
        }
    }
}

function swapLinks(
    res_polygon: Polygon,
    wrk_polygon: Polygon,
    intersections: PolygonIntersections,
    options?: ToleranceOptions
): void {
    if (intersections.int_points1.length === 0) return;

    for (let i = 0; i < intersections.int_points1.length; i++) {
        const int_point1 = intersections.int_points1[i];
        const int_point2 = intersections.int_points2[i];

        // Simple case - find continuation on the other polygon

        // Process edge from res_polygon
        if (int_point1.edge_before !== undefined && int_point1.edge_after === undefined) {
            // swap need
            if (int_point2.edge_before === undefined && int_point2.edge_after !== undefined) {
                // simple case
                // Connect edges
                int_point1.edge_before.next = int_point2.edge_after;
                int_point2.edge_after.prev = int_point1.edge_before;

                // Fill in missed links in intersection points
                int_point1.edge_after = int_point2.edge_after;
                int_point2.edge_before = int_point1.edge_before;
            }
        }
        // Process edge from wrk_polygon
        if (int_point2.edge_before !== undefined && int_point2.edge_after === undefined) {
            // swap need
            if (int_point1.edge_before === undefined && int_point1.edge_after !== undefined) {
                // simple case
                // Connect edges
                int_point2.edge_before.next = int_point1.edge_after;
                int_point1.edge_after.prev = int_point2.edge_before;

                // Complete missed links
                int_point2.edge_after = int_point1.edge_after;
                int_point1.edge_before = int_point2.edge_before;
            }
        }

        // Continuation not found - complex case
        // Continuation will be found on the same polygon.
        // It happens when intersection point is actually touching point
        // Polygon1
        if (int_point1.edge_before !== undefined && int_point1.edge_after === undefined) {
            // still swap need
            for (const int_point of intersections.int_points1_sorted) {
                if (int_point === int_point1) continue; // skip same
                if (int_point.edge_before === undefined && int_point.edge_after !== undefined) {
                    if (int_point.pt.equalTo(int_point1.pt, options)) {
                        // Connect edges
                        int_point1.edge_before.next = int_point.edge_after;
                        int_point.edge_after.prev = int_point1.edge_before;

                        // Complete missed links
                        int_point1.edge_after = int_point.edge_after;
                        int_point.edge_before = int_point1.edge_before;
                    }
                }
            }
        }
        // Polygon2
        if (int_point2.edge_before !== undefined && int_point2.edge_after === undefined) {
            // still swap need
            for (const int_point of intersections.int_points2_sorted) {
                if (int_point === int_point2) continue; // skip same
                if (int_point.edge_before === undefined && int_point.edge_after !== undefined) {
                    if (int_point.pt.equalTo(int_point2.pt, options)) {
                        // Connect edges
                        int_point2.edge_before.next = int_point.edge_after;
                        int_point.edge_after.prev = int_point2.edge_before;

                        // Complete missed links
                        int_point2.edge_after = int_point.edge_after;
                        int_point.edge_before = int_point2.edge_before;
                    }
                }
            }
        }
    }
    // Sanity check that no dead ends left
}

/** @internal */
export function removeOldFaces(polygon: Polygon, int_points: PolygonIntersectionPoint[]): void {
    for (const int_point of int_points) {
        polygon.faces.delete(int_point.face!);
        int_point.face = undefined;
        // Edge.face is typed as always set; it is unset here until restoreFaces() builds the new faces
        if (int_point.edge_before) (int_point.edge_before.face as Face | undefined) = undefined;
        if (int_point.edge_after) (int_point.edge_after.face as Face | undefined) = undefined;
    }
}

/** @internal */
export function restoreFaces(
    polygon: Polygon,
    int_points: PolygonIntersectionPoint[],
    other_int_points: PolygonIntersectionPoint[]
): void {
    // For each intersection point - create new face
    for (const int_point of int_points) {
        if (int_point.edge_before === undefined || int_point.edge_after === undefined)
            // completely deleted
            continue;
        if (int_point.face)
            // already restored
            continue;

        if (int_point.edge_after.face || int_point.edge_before.face)
            // Face already created. Possible case in duplicated intersection points
            continue;

        const first = int_point.edge_after; // face start
        const last = int_point.edge_before; // face end;

        try {
            LinkedList.testInfiniteLoop(first); // check and throw error if infinite loop found
        } catch {
            throw Errors.CANNOT_COMPLETE_BOOLEAN_OPERATION;
        }

        const face = polygon.addFace(first, last);

        // Mark intersection points from the newly create face
        // to avoid multiple creation of the same face.
        // Face was assigned to each edge of new face in addFace function
        for (const int_point_tmp of int_points) {
            if (
                int_point_tmp.edge_before &&
                int_point_tmp.edge_after &&
                int_point_tmp.edge_before.face === face &&
                int_point_tmp.edge_after.face === face
            ) {
                int_point_tmp.face = face;
            }
        }
        // Mark other intersection points as well
        for (const int_point_tmp of other_int_points) {
            if (
                int_point_tmp.edge_before &&
                int_point_tmp.edge_after &&
                int_point_tmp.edge_before.face === face &&
                int_point_tmp.edge_after.face === face
            ) {
                int_point_tmp.face = face;
            }
        }
    }
}

function removeNotRelevantNotIntersectedFaces(
    polygon: Polygon,
    notIntersectedFaces: Face[],
    op: BooleanOperation,
    is_res_polygon: boolean
): void {
    for (const face of notIntersectedFaces) {
        const rel = face.first.bv;
        if (
            (op === BOOLEAN_UNION && rel === INSIDE) ||
            (op === BOOLEAN_SUBTRACT && rel === INSIDE && is_res_polygon) ||
            (op === BOOLEAN_SUBTRACT && rel === OUTSIDE && !is_res_polygon) ||
            (op === BOOLEAN_INTERSECT && rel === OUTSIDE)
        ) {
            polygon.deleteFace(face);
        }
    }
}

function removeDetachedEdges(polygon: Polygon): void {
    const detachedEdges: PolygonEdge[] = [];
    for (const edge of polygon.edges) {
        if (!edge.face || !polygon.faces.has(edge.face)) {
            detachedEdges.push(edge);
        }
    }
    for (const edge of detachedEdges) {
        polygon.edges.delete(edge);
    }
}
