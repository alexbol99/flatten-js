import {Box} from '../math/box';
import {Ray} from '../shapes/ray';
import {isSegment} from '../utils/kind';
import * as Utils from '../utils/utils';
import * as Constants from '../utils/constants';
import type {Arc} from '../shapes/arc';
import type {Point} from '../shapes/point';
import type {Polygon} from '../shapes/polygon';
import type {Inclusion} from '../utils/constants';
import type {ToleranceOptions} from '../types';

/**
 * Implements ray shooting algorithm. Returns relation between point and polygon: inside, outside or boundary
 * @param polygon - polygon to test
 * @param point - point to test
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns INSIDE, OUTSIDE or BOUNDARY
 *
 * @example
 * import {INSIDE, Point, Polygon, ray_shoot} from '@flatten-js/core';
 *
 * const polygon = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
 * ray_shoot(polygon, new Point(5, 5)) === INSIDE; // => true
 */
export function ray_shoot(polygon: Polygon, point: Point, options?: ToleranceOptions): Inclusion {
    // 1. Quick reject
    // if (polygon.box.not_intersect(point.box)) {
    //     return OUTSIDE;
    // }

    const ray = new Ray(point);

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

    // 3. Check if boundary, and count the edges that cross the ray with no tolerance. The count matters only if
    // the point is not on the boundary, so it lies clearly on one side of every edge. Each vertex is either above
    // the ray or not, and both edges that share it get the same answer. So a ray that passes through a vertex,
    // runs along an edge or grazes an arc never counts a crossing twice or loses one, however close the contact is.
    let inside = false;
    for (const edge of resp_edges) {
        if (edge.shape.contains(point, options)) return Constants.BOUNDARY;

        // The start is taken from the previous edge: the two may differ by a rounding error
        const start = (edge.prev ?? edge).end;
        const end = edge.end;
        // A point equal to a vertex is on the boundary too. equalTo() compares x and y separately, so such a point
        // may be up to 1.41 tolerances away from the edges, and contains() misses it (issue #368)
        if (start.equalTo(point, options) || end.equalTo(point, options)) return Constants.BOUNDARY;

        if (isSegment(edge.shape)) {
            if (segmentCrossesRay(start, end, point)) inside = !inside;
        } else if (arcCrossesRay(edge.shape, start.y, end.y, point)) {
            inside = !inside;
        }
    }

    // 4. Odd or even?
    return inside ? Constants.INSIDE : Constants.OUTSIDE;
}

/**
 * True if the segment crosses the horizontal ray that goes from the point to the right.
 * The upper end is excluded and the lower end is included, so that a shared vertex is counted once.
 */
function segmentCrossesRay(start: Point, end: Point, point: Point): boolean {
    if (start.y > point.y === end.y > point.y) return false;
    const t = (point.y - start.y) / (end.y - start.y);
    return start.x + t * (end.x - start.x) > point.x;
}

/**
 * True if the arc crosses the horizontal ray that goes from the point to the right an odd number of times.
 * The arc is cut at its top and bottom points into parts that only rise or only fall, and each part is
 * counted as a segment is.
 * @param arc
 * @param startY - y of the vertex where the arc starts
 * @param endY - y of the vertex where the arc ends
 * @param point - start of the ray, not on the arc
 */
function arcCrossesRay(arc: Arc, startY: number, endY: number, point: Point): boolean {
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
