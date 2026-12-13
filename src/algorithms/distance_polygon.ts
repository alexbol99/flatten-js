import {Segment} from '../classes/segment';
import {isSegment} from '../utils/kind';
import {LT} from '../utils/utils';
import {point2segment} from './distance_linear';
import {point2arc} from './distance_curves';
import type {Arc} from '../classes/arc';
import type {Edge} from '../classes/edge';
import type {Point} from '../classes/point';
import type {Polygon} from '../classes/polygon';
import type {Circle} from '../classes/circle';
import type {Line} from '../classes/line';
import type {DistanceResult} from '../types';

/**
 * Distance pair functions of the polygon group (ADR 0001, sections 2 and 3).
 * Collected by the Distance object in distance.ts.
 */

/**
 * Calculate distance and shortest segment between point and edge
 * @param pt
 * @param edge
 * @returns distance and shortest segment
 */
export function point2edge(pt: Point, edge: Edge): DistanceResult {
    return isSegment(edge.shape) ? point2segment(pt, edge.shape) : point2arc(pt, edge.shape as Arc);
}

/**
 * Calculate distance and shortest segment between point and polygon
 * @param point
 * @param polygon
 * @returns distance and shortest segment
 */
export function point2polygon(point: Point, polygon: Polygon): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const edge of polygon.edges) {
        const [dist, shortest_segment] = point2edge(point, edge);
        if (LT(dist, min_dist_and_segment[0])) {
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
 * @returns distance and shortest segment
 */
export function shape2polygon(shape: Segment | Line | Circle | Arc, polygon: Polygon): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const edge of polygon.edges) {
        const [dist, shortest_segment] = shape.distanceTo(edge.shape);
        if (LT(dist, min_dist_and_segment[0])) {
            min_dist_and_segment = [dist, shortest_segment];
        }
    }
    return min_dist_and_segment;
}

/**
 * Calculate distance and shortest segment between two polygons
 * @param polygon1
 * @param polygon2
 * @returns distance and shortest segment
 */
export function polygon2polygon(polygon1: Polygon, polygon2: Polygon): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const edge1 of polygon1.edges) {
        for (const edge2 of polygon2.edges) {
            const [dist, shortest_segment] = edge1.shape.distanceTo(edge2.shape);
            if (LT(dist, min_dist_and_segment[0])) {
                min_dist_and_segment = [dist, shortest_segment];
            }
        }
    }
    return min_dist_and_segment;
}
