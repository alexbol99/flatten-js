/**
 * @module RayShoot
 */
"use strict";
import Flatten from '../flatten';
import * as Constants from '../utils/constants';
/**
 * Implements ray shooting algorithm. Returns relation between point and polygon: inside, outside or boundary
 * @param {Polygon} polygon - polygon to test
 * @param {Point} point - point to test
 * @param {boolean} [toleranceBox=false] - also treat an outside point equalTo() a point on a slanted edge as boundary
 * @returns {INSIDE|OUTSIDE|BOUNDARY}
 */
export function ray_shoot(polygon, point, toleranceBox = false) {
    // 1. Quick reject
    // if (polygon.box.not_intersect(point.box)) {
    //     return Flatten.OUTSIDE;
    // }

    let ray = new Flatten.Ray(point);

    // 2. Locate relevant edges of the polygon
    const searchBox = new Flatten.Box(
        ray.box.xmin-Flatten.DP_TOL, ray.box.ymin-Flatten.DP_TOL,
        ray.box.xmax+Flatten.DP_TOL, ray.box.ymax+Flatten.DP_TOL
    );

    if (polygon.box.not_intersect(searchBox)) {
        return Constants.OUTSIDE;
    }

    let resp_edges = polygon.edges.search(searchBox);

    if (resp_edges.length === 0) {
        return Constants.OUTSIDE;
    }

    // 2.5 Check if boundary
    // Also treat points equalTo() a vertex as boundary: Point.equalTo() checks x and y
    // separately, whereas edge.shape.contains() uses Euclidean distance, so points in the
    // corners of the tolerance box around a vertex would otherwise miss splitting and be
    // classified as outside (issue #368).
    let nearBoundary = false;
    for (let edge of resp_edges) {
        if (edge.shape.contains(point) || edge.start.equalTo(point) || edge.end.equalTo(point)) {
            return Constants.BOUNDARY;
        }
        if (toleranceBox && edge.shape instanceof Flatten.Segment && pointNearSegment(edge.shape, point)) {
            nearBoundary = true;
        }
    }

    // 3. Count the edges that cross the ray, with no tolerance: the point is not on the boundary here,
    // so it lies clearly on one side of every edge. Each vertex is either above the ray or not, and both
    // edges that share it get the same answer. So a ray that passes through a vertex, runs along an edge
    // or grazes an arc never counts a crossing twice or loses one, however close the contact is.
    let inside = false;
    for (const edge of resp_edges) {
        // The start is taken from the previous edge: the two may differ by a rounding error
        const start = (edge.prev || edge).end;
        if (edge.shape instanceof Flatten.Segment) {
            if (segmentCrossesRay(start, edge.end, point)) inside = !inside;
        } else if (arcCrossesRay(edge.shape, start.y, edge.end.y, point)) {
            inside = !inside;
        }
    }

    // A point outside the polygon but equalTo() a point on a slanted edge is on its boundary
    // within the same axis-wise tolerance as issue #368 (issue #375)
    if (toleranceBox && !inside && nearBoundary) {
        return Constants.BOUNDARY;
    }

    // 4. Odd or even?
    return inside ? Constants.INSIDE : Constants.OUTSIDE;
}

/**
 * True if the tolerance box of the point (DP_TOL on each axis, as in Point.equalTo())
 * intersects the segment. edge.shape.contains() uses Euclidean distance, so a point
 * just outside a slanted edge can be equalTo() a point on the edge and still fail it.
 * @param {Segment} segment
 * @param {Point} point
 * @returns {boolean}
 */
function pointNearSegment(segment, point) {
    const tol = Flatten.DP_TOL;
    let tmin = 0;
    let tmax = 1;
    for (const axis of ['x', 'y']) {
        const start = segment.start[axis];
        const delta = segment.end[axis] - start;
        const low = point[axis] - tol;
        const high = point[axis] + tol;
        if (delta === 0) {
            if (start <= low || start >= high) return false;
        } else {
            let t1 = (low - start) / delta;
            let t2 = (high - start) / delta;
            if (t1 > t2) {
                const tmp = t1;
                t1 = t2;
                t2 = tmp;
            }
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin >= tmax) return false;
        }
    }
    return true;
}

/**
 * True if the segment crosses the horizontal ray that goes from the point to the right.
 * The upper end is excluded and the lower end is included, so that a shared vertex is counted once.
 * @param {Point} start
 * @param {Point} end
 * @param {Point} point - start of the ray
 * @returns {boolean}
 */
function segmentCrossesRay(start, end, point) {
    if (start.y > point.y === end.y > point.y) return false;
    const t = (point.y - start.y) / (end.y - start.y);
    return start.x + t * (end.x - start.x) > point.x;
}

/**
 * True if the arc crosses the horizontal ray that goes from the point to the right an odd number of times.
 * The arc is cut at its top and bottom points into parts that only rise or only fall, and each part is
 * counted as a segment is.
 * @param {Arc} arc
 * @param {number} startY - y of the vertex where the arc starts
 * @param {number} endY - y of the vertex where the arc ends
 * @param {Point} point - start of the ray, not on the arc
 * @returns {boolean}
 */
function arcCrossesRay(arc, startY, endY, point) {
    const {pc, r, sweep} = arc;
    const insideCircle = Math.hypot(point.x - pc.x, point.y - pc.y) < r;
    // Is the point to the left of the right / of the left half of the circle, at the height of the point
    const leftOfRightHalf = insideCircle || point.x < pc.x;
    const leftOfLeftHalf = !insideCircle && point.x < pc.x;

    // Angles are measured from the bottom point in the direction of the arc:
    // the bottom is at 0, 2PI, .. and the top is at PI, 3PI, ..
    const fromBottom = (arc.counterClockwise ? 1 : -1) * (arc.startAngle + Math.PI / 2);
    const startAngle = fromBottom - Math.floor(fromBottom / Constants.PIx2) * Constants.PIx2;
    const endAngle = startAngle + sweep;

    let crosses = false;
    let above = startY > point.y;
    // Number of the half of the circle: even halves go up, odd halves go down
    for (let half = Math.floor(startAngle / Math.PI); ; half++) {
        const goesUp = half % 2 === 0;
        const isLast = (half + 1) * Math.PI >= endAngle;
        const nextY = isLast ? endY : goesUp ? pc.y + r : pc.y - r;
        const nextAbove = nextY > point.y;
        // A counterclockwise arc goes up along the right half, a clockwise arc along the left half
        if (above !== nextAbove && (goesUp === arc.counterClockwise ? leftOfRightHalf : leftOfLeftHalf)) {
            crosses = !crosses;
        }
        if (isLast) return crosses;
        above = nextAbove;
    }
}
