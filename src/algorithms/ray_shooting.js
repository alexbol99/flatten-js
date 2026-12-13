/**
 * @module RayShoot
 */
'use strict';
import {Box} from '../classes/box';
import {Ray} from '../classes/ray';
import {Line} from '../classes/line';
import {Vector} from '../classes/vector';
import {isSegment} from '../utils/kind';
import * as Utils from '../utils/utils';
import * as Constants from '../utils/constants';
/**
 * Implements ray shooting algorithm. Returns relation between point and polygon: inside, outside or boundary
 * @param {Polygon} polygon - polygon to test
 * @param {Point} point - point to test
 * @returns {INSIDE|OUTSIDE|BOUNDARY}
 */
export function ray_shoot(polygon, point) {
    let contains = undefined;

    // 1. Quick reject
    // if (polygon.box.not_intersect(point.box)) {
    //     return OUTSIDE;
    // }

    let ray = new Ray(point);
    let line = new Line(ray.pt, ray.norm);

    // 2. Locate relevant edges of the polygon
    const searchBox = new Box(
        ray.box.xmin - Utils.getTolerance(),
        ray.box.ymin - Utils.getTolerance(),
        ray.box.xmax + Utils.getTolerance(),
        ray.box.ymax + Utils.getTolerance()
    );

    if (polygon.box.not_intersect(searchBox)) {
        return Constants.OUTSIDE;
    }

    let resp_edges = polygon.edges.search(searchBox);

    if (resp_edges.length === 0) {
        return Constants.OUTSIDE;
    }

    // 2.5 Check if boundary
    for (let edge of resp_edges) {
        if (edge.shape.contains(point)) {
            return Constants.BOUNDARY;
        }
    }

    // Use half-open crossings for segment-only faces containing tiny segments.
    // This preserves crossings through chains whose total length exceeds tolerance.
    const segmentFaces = new Set();
    const checkedFaces = new Set();
    for (const edge of resp_edges) {
        if (edge.isSegment && Utils.EQ_0(edge.length) && !checkedFaces.has(edge.face)) {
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

    let faces = [...polygon.faces];

    // 3. Calculate intersections
    let intersections = [];
    for (let edge of resp_edges) {
        // Segment-only faces with tiny edges were counted above.
        if (segmentFaces.has(edge.face)) continue;
        // A tolerance-zero edge has no tangent and contributes no crossing.
        if (Utils.EQ_0(edge.length)) continue;
        for (let ip of ray.intersect(edge.shape)) {
            // If intersection is equal to query point then point lays on boundary
            if (ip.equalTo(point)) {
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
        if (Utils.LT(i1.pt.x, i2.pt.x)) {
            return -1;
        }
        if (Utils.GT(i1.pt.x, i2.pt.x)) {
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
    const countedContacts = new Set();
    // Walk results per direction, shared by all hits on the same run of edges on the ray,
    // so that a long run is traversed once rather than once per hit
    const offLineBackward = new Map();
    const offLineForward = new Map();

    for (const intersection of intersections) {
        const {pt, edge} = intersection;
        const shape = edge.shape;

        let edge_before, edge_after;
        if (pt.equalTo(shape.start)) {
            edge_before = edge.prev;
            edge_after = edge;
        } else if (pt.equalTo(shape.end)) {
            edge_before = edge;
            edge_after = edge.next;
        } else {
            /* intersection point is not a vertex */
            if (isSegment(shape)) {
                if (!isOnRayLine(edge, line)) counter++;
            } else {
                /* Check if ray does not touch the curve in the extremal (top or bottom) point */
                let box = shape.box;
                if (!(Utils.EQ(pt.y, box.ymin) || Utils.EQ(pt.y, box.ymax))) {
                    counter++;
                }
            }
            continue;
        }

        // Step over zero-length edges and edges lying on the ray on both sides of the vertex
        const edge_in = skipEdgesOnRayLine(edge_before, line, false, offLineBackward);
        const edge_out = skipEdgesOnRayLine(edge_after, line, true, offLineForward);
        if (edge_in === undefined || edge_out === undefined) continue; // whole face lies on the ray

        if (countedContacts.has(edge_out)) continue; // same contact already reached from another edge
        countedContacts.add(edge_out);

        if (sideOfRayLine(edge_in, line, false) !== sideOfRayLine(edge_out, line, true)) {
            counter++;
        }
    }

    // 6. Odd or even?
    contains = counter % 2 === 1 ? Constants.INSIDE : Constants.OUTSIDE;
    return contains;
}

/**
 * True if the edge has no extent off the ray line: zero length, or a segment with both ends on the line.
 * @param {Edge} edge
 * @param {Line} line - supporting line of the ray
 * @returns {boolean}
 */
function isOnRayLine(edge, line) {
    if (Utils.EQ_0(edge.length)) return true;
    return isSegment(edge.shape) && edge.shape.start.on(line) && edge.shape.end.on(line);
}

/**
 * Walk along the face from the given edge (forward or backward) while edges lie on the ray line.
 * @param {Edge} edge - first edge to check
 * @param {Line} line - supporting line of the ray
 * @param {boolean} forward - walk direction
 * @param {Map<Edge, Edge|undefined>} cache - results of earlier walks in the same direction for this ray
 * @returns {Edge|undefined} first edge that leaves the line, or undefined if the whole face lies on it
 */
function skipEdgesOnRayLine(edge, line, forward, cache) {
    const visited = [];
    let current = edge;
    let result;
    while (true) {
        if (cache.has(current)) {
            result = cache.get(current);
            break;
        }
        if (!isOnRayLine(current, line)) {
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
 * @param {Edge} edge - edge that does not lie on the line
 * @param {Line} line - supporting line of the ray
 * @param {boolean} fromStart - true if the vertex is the start of the edge, false if it is the end
 * @returns {boolean} true if the edge goes to the left of the line (along the line normal)
 */
function sideOfRayLine(edge, line, fromStart) {
    const shape = edge.shape;
    if (isSegment(shape)) {
        // A segment that is not on the line has its other end off the line
        return (fromStart ? shape.end : shape.start).leftTo(line);
    }
    // Arc: follow its tangent at the vertex. If the arc really touches the line there
    // (center at distance r from the line), it bends towards its center.
    // A tangent that is only nearly parallel to the ray (very large radius) keeps its own sign.
    const tangent = fromStart ? shape.tangentInStart() : shape.tangentInEnd();
    const dot = tangent.dot(line.norm);
    if (!Utils.EQ_0(dot)) return dot > 0;
    const centerDistance = Math.abs(new Vector(line.pt, shape.pc).dot(line.norm));
    if (Utils.EQ(centerDistance, shape.r)) return shape.pc.leftTo(line);
    return dot > 0;
}
