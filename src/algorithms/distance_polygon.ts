import {Segment} from '../shapes/segment';
import {isSegment} from '../utils/kind';
import {LT} from '../utils/utils';
import {point2segment} from './distance_linear';
import {point2arc} from './distance_curves';
import type {Arc} from '../shapes/arc';
import type {Edge} from '../shapes/edge';
import type {Point} from '../shapes/point';
import type {Polygon} from '../shapes/polygon';
import type {Circle} from '../shapes/circle';
import type {Line} from '../shapes/line';
import type {DistanceResult, ToleranceOptions} from '../types';

/**
 * Distance pair functions of the polygon group (ADR 0001, sections 2 and 3).
 * Collected by the Distance object in distance.ts.
 */

/**
 * Calculate distance and shortest segment between point and edge
 * @param pt
 * @param edge
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function point2edge(pt: Point, edge: Edge, options?: ToleranceOptions): DistanceResult {
    return isSegment(edge.shape) ? point2segment(pt, edge.shape, options) : point2arc(pt, edge.shape as Arc, options);
}

/**
 * Calculate distance and shortest segment between point and polygon
 * @param point
 * @param polygon
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function point2polygon(point: Point, polygon: Polygon, options?: ToleranceOptions): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const edge of polygon.edges) {
        const [dist, shortest_segment] = point2edge(point, edge, options);
        if (LT(dist, min_dist_and_segment[0], options)) {
            min_dist_and_segment = [dist, shortest_segment];
        }
    }
    return min_dist_and_segment;
}

/**
 * Calculate distance and shortest segment between a segment, line, circle or arc and a polygon by
 * checking every edge
 * @param shape
 * @param polygon
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function shape2polygon(
    shape: Segment | Line | Circle | Arc,
    polygon: Polygon,
    options?: ToleranceOptions
): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const edge of polygon.edges) {
        const [dist, shortest_segment] = shape.distanceTo(edge.shape, options);
        if (LT(dist, min_dist_and_segment[0], options)) {
            min_dist_and_segment = [dist, shortest_segment];
        }
    }
    return min_dist_and_segment;
}

/**
 * Calculate distance and shortest segment between two polygons
 * @param polygon1
 * @param polygon2
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function polygon2polygon(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const edge1 of polygon1.edges) {
        for (const edge2 of polygon2.edges) {
            const [dist, shortest_segment] = edge1.shape.distanceTo(edge2.shape, options);
            if (LT(dist, min_dist_and_segment[0], options)) {
                min_dist_and_segment = [dist, shortest_segment];
            }
        }
    }
    return min_dist_and_segment;
}
