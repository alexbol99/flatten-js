/**
 * @module RayShoot
 */
import {Box} from '../math/box';
import {Ray} from '../shapes/ray';
import {Line} from '../shapes/line';
import {Vector} from '../math/vector';
import {isSegment} from '../utils/kind';
import * as Utils from '../utils/utils';
import * as Constants from '../utils/constants';
import type {PolygonEdge} from '../shapes/edge';
import type {Face} from '../shapes/face';
import type {Point} from '../shapes/point';
import type {Polygon} from '../shapes/polygon';
import type {Inclusion} from '../utils/constants';
import type {ToleranceOptions} from '../types';

/** Crossing of the ray with a polygon edge */
interface RayIntersection {
    pt: Point;
    edge: PolygonEdge;
    face_index: number;
}
/**
 * Implements ray shooting algorithm. Returns relation between point and polygon: inside, outside or boundary
 * @param polygon - polygon to test
 * @param point - point to test
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns INSIDE, OUTSIDE or BOUNDARY
 */
export function ray_shoot(polygon: Polygon, point: Point, options?: ToleranceOptions): Inclusion {
    // 1. Quick reject
    // if (polygon.box.not_intersect(point.box)) {
    //     return OUTSIDE;
    // }

    const ray = new Ray(point);
    const line = new Line(ray.pt, ray.norm, options);

    // 2. Locate relevant edges of the polygon
    const margin = Utils.searchMargin(options);
    const searchBox = new Box(
        ray.box.xmin - margin,
        ray.box.ymin - margin,
        ray.box.xmax + margin,
        ray.box.ymax + margin
    );

    if (polygon.box.not_intersect(searchBox)) {
        return Constants.OUTSIDE;
    }

    const resp_edges = polygon.edges.search(searchBox);

    if (resp_edges.length === 0) {
        return Constants.OUTSIDE;
    }

    // 2.5 Check if boundary
    for (const edge of resp_edges) {
        if (edge.shape.contains(point, options)) {
            return Constants.BOUNDARY;
        }
    }

    // Use half-open crossings for segment-only faces containing tiny segments.
    // This preserves crossings through chains whose total length exceeds tolerance.
    const segmentFaces = new Set<Face>();
    const checkedFaces = new Set<Face>();
    for (const edge of resp_edges) {
        if (edge.isSegment && Utils.EQ_0(edge.length, options) && !checkedFaces.has(edge.face)) {
            checkedFaces.add(edge.face);
            if ([...edge.face].every(faceEdge => faceEdge.isSegment)) segmentFaces.add(edge.face);
        }
    }
    let segmentCounter = 0;
    for (const edge of resp_edges) {
        if (!segmentFaces.has(edge.face)) continue;
        const start = edge.start;
        const end = edge.end;
        if (start.y > point.y !== end.y > point.y) {
            const t = (point.y - start.y) / (end.y - start.y);
            if (start.x + t * (end.x - start.x) > point.x) segmentCounter++;
        }
    }

    const faces = [...polygon.faces];

    // 3. Calculate intersections
    const intersections: RayIntersection[] = [];
    for (const edge of resp_edges) {
        // Segment-only faces with tiny edges were counted above.
        if (segmentFaces.has(edge.face)) continue;
        // A tolerance-zero edge has no tangent and contributes no crossing.
        if (Utils.EQ_0(edge.length, options)) continue;
        for (const ip of ray.intersect(edge.shape, options)) {
            // If intersection is equal to query point then point lays on boundary
            if (ip.equalTo(point, options)) {
                return Constants.BOUNDARY;
            }

            intersections.push({
                pt: ip,
                edge: edge,
                face_index: faces.indexOf(edge.face)
            });
        }
    }

    // 4. Sort intersection in x-ascending order
    intersections.sort((i1, i2) => {
        if (Utils.LT(i1.pt.x, i2.pt.x, options)) {
            return -1;
        }
        if (Utils.GT(i1.pt.x, i2.pt.x, options)) {
            return 1;
        }
        if (i1.face_index < i2.face_index) {
            return -1;
        }
        if (i1.face_index > i2.face_index) {
            return 1;
        }
        if (i1.edge.arc_length < i2.edge.arc_length) {
            return -1;
        }
        if (i1.edge.arc_length > i2.edge.arc_length) {
            return 1;
        }
        return 0;
    });

    // 5. Count real intersections, exclude touching.
    // When the ray passes through a vertex, the boundary may also run along the ray for a while
    // (collinear segments, issue #229). Such a contact is a crossing only if the boundary
    // arrives from one side of the ray and leaves to the other side. Each contact is counted once,
    // keyed by the first edge that leaves the ray, however many of its points the ray hit.
    let counter = segmentCounter;
    const countedContacts = new Set<PolygonEdge>();
    // Walk results per direction, shared by all hits on the same run of edges on the ray,
    // so that a long run is traversed once rather than once per hit
    const offLineBackward = new Map<PolygonEdge, PolygonEdge | undefined>();
    const offLineForward = new Map<PolygonEdge, PolygonEdge | undefined>();

    for (const intersection of intersections) {
        const {pt, edge} = intersection;
        const shape = edge.shape;

        let edge_before: PolygonEdge, edge_after: PolygonEdge;
        if (pt.equalTo(shape.start, options)) {
            edge_before = edge.prev;
            edge_after = edge;
        } else if (pt.equalTo(shape.end, options)) {
            edge_before = edge;
            edge_after = edge.next;
        } else {
            /* intersection point is not a vertex */
            if (isSegment(shape)) {
                if (!isOnRayLine(edge, line, options)) counter++;
            } else {
                /* Check if ray does not touch the curve in the extremal (top or bottom) point */
                const box = shape.box;
                if (!(Utils.EQ(pt.y, box.ymin, options) || Utils.EQ(pt.y, box.ymax, options))) {
                    counter++;
                }
            }
            continue;
        }

        // Step over zero-length edges and edges lying on the ray on both sides of the vertex
        const edge_in = skipEdgesOnRayLine(edge_before, line, false, offLineBackward, options);
        const edge_out = skipEdgesOnRayLine(edge_after, line, true, offLineForward, options);
        if (edge_in === undefined || edge_out === undefined) continue; // whole face lies on the ray

        if (countedContacts.has(edge_out)) continue; // same contact already reached from another edge
        countedContacts.add(edge_out);

        if (sideOfRayLine(edge_in, line, false, options) !== sideOfRayLine(edge_out, line, true, options)) {
            counter++;
        }
    }

    // 6. Odd or even?
    return counter % 2 === 1 ? Constants.INSIDE : Constants.OUTSIDE;
}

/**
 * True if the edge has no extent off the ray line: zero length, or a segment with both ends on the line.
 * @param edge
 * @param line - supporting line of the ray
 * @param options - comparison options, see {@link ToleranceOptions}
 */
function isOnRayLine(edge: PolygonEdge, line: Line, options?: ToleranceOptions): boolean {
    if (Utils.EQ_0(edge.length, options)) return true;
    return isSegment(edge.shape) && edge.shape.start.on(line, options) && edge.shape.end.on(line, options);
}

/**
 * Walk along the face from the given edge (forward or backward) while edges lie on the ray line.
 * @param edge - first edge to check
 * @param line - supporting line of the ray
 * @param forward - walk direction
 * @param cache - results of earlier walks in the same direction for this ray
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns first edge that leaves the line, or undefined if the whole face lies on it
 */
function skipEdgesOnRayLine(
    edge: PolygonEdge,
    line: Line,
    forward: boolean,
    cache: Map<PolygonEdge, PolygonEdge | undefined>,
    options?: ToleranceOptions
): PolygonEdge | undefined {
    const visited: PolygonEdge[] = [];
    let current = edge;
    let result: PolygonEdge | undefined;
    while (true) {
        if (cache.has(current)) {
            result = cache.get(current);
            break;
        }
        if (!isOnRayLine(current, line, options)) {
            result = current;
            break;
        }
        visited.push(current);
        current = forward ? current.next : current.prev;
        if (current === edge) {
            result = undefined;
            break;
        }
    }
    for (const visitedEdge of visited) cache.set(visitedEdge, result);
    return result;
}

/**
 * Side of the ray line to which the edge goes from its vertex on the line.
 * @param edge - edge that does not lie on the line
 * @param line - supporting line of the ray
 * @param fromStart - true if the vertex is the start of the edge, false if it is the end
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns true if the edge goes to the left of the line (along the line normal)
 */
function sideOfRayLine(edge: PolygonEdge, line: Line, fromStart: boolean, options?: ToleranceOptions): boolean {
    const shape = edge.shape;
    if (isSegment(shape)) {
        // A segment that is not on the line has its other end off the line
        return (fromStart ? shape.end : shape.start).leftTo(line, options);
    }
    // Arc: follow its tangent at the vertex. If the arc really touches the line there
    // (center at distance r from the line), it bends towards its center.
    // A tangent that is only nearly parallel to the ray (very large radius) keeps its own sign.
    const tangent = fromStart ? shape.tangentInStart() : shape.tangentInEnd();
    const dot = tangent.dot(line.norm);
    if (!Utils.EQ_0(dot, options)) return dot > 0;
    const centerDistance = Math.abs(new Vector(line.pt, shape.pc).dot(line.norm));
    if (Utils.EQ(centerDistance, shape.r, options)) return shape.pc.leftTo(line, options);
    return dot > 0;
}
