import * as Intersection from './intersection_linear';
import {Segment} from '../shapes/segment';
import {Vector} from '../math/vector';
import {isPlanarSet} from '../utils/kind';
import {GT, LT} from '../utils/utils';
import type {Line} from '../shapes/line';
import type {Point} from '../shapes/point';
import type {PlanarSet, PlanarSetShape} from '../data_structures/planar_set';
import type {AnyShape, DistanceResult} from '../types';

/** A shape that measures its distance to other shapes */
interface Measurable {
    distanceTo(shape: AnyShape): DistanceResult;
}

/** A shape made of edges, as Multiline: iterable edges, each holding its shape */
type EdgeIterable = Iterable<{shape: AnyShape}>;

/**
 * Calculate distance and shortest segment between points
 * @param pt1
 * @param pt2
 * @returns distance and shortest segment
 */
export function point2point(pt1: Point, pt2: Point): DistanceResult {
    return pt1.distanceTo(pt2);
}

/**
 * Calculate distance and shortest segment between point and line
 * @param pt
 * @param line
 * @returns distance and shortest segment
 */
export function point2line(pt: Point, line: Line): DistanceResult {
    const closest_point = pt.projectionOn(line);
    const vec = new Vector(pt, closest_point);
    return [vec.length, new Segment(pt, closest_point)];
}

/**
 * Calculate distance and shortest segment between point and segment
 * @param pt
 * @param segment
 * @returns distance and shortest segment
 */
export function point2segment(pt: Point, segment: Segment): DistanceResult {
    /* Degenerated case of zero-length segment */
    if (segment.start.equalTo(segment.end)) {
        return point2point(pt, segment.start);
    }

    const v_seg = new Vector(segment.start, segment.end);
    const v_ps2pt = new Vector(segment.start, pt);
    const v_pe2pt = new Vector(segment.end, pt);
    const start_sp = v_seg.dot(v_ps2pt);
    /* dot product v_seg * v_ps2pt */
    const end_sp = -v_seg.dot(v_pe2pt);
    /* minus dot product v_seg * v_pe2pt */

    // Exact comparison: the products are lengths multiplied by the segment length, so a tolerance here
    // would let a very short segment reach far past its ends
    if (start_sp >= 0 && end_sp >= 0) {
        /* point inside segment scope */
        const v_unit = segment.tangentInStart(); // new Vector(v_seg.x / this.length, v_seg.y / this.length);
        /* unit vector ||v_unit|| = 1 */
        const dist = Math.abs(v_unit.cross(v_ps2pt));
        /* dist = abs(v_unit x v_ps2pt) */
        const closest_point = segment.start.translate(v_unit.multiply(v_unit.dot(v_ps2pt)));
        return [dist, new Segment(pt, closest_point)];
    } else if (start_sp < 0) {
        /* point is out of scope closer to ps */
        return pt.distanceTo(segment.start);
    } else {
        /* point is out of scope closer to pe */
        return pt.distanceTo(segment.end);
    }
}

/**
 * Calculate distance and shortest segment between segment and line
 * @param seg
 * @param line
 */
export function segment2line(seg: Segment, line: Line): DistanceResult {
    const ip = seg.intersect(line);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])]; // distance = 0, closest point is the first point
    }
    const dist_and_segment: DistanceResult[] = [];
    dist_and_segment.push(point2line(seg.start, line));
    dist_and_segment.push(point2line(seg.end, line));

    sort(dist_and_segment);
    return dist_and_segment[0];
}

/**
 * Calculate distance and shortest segment between two segments
 * @param seg1
 * @param seg2
 * @returns distance and shortest segment
 */
export function segment2segment(seg1: Segment, seg2: Segment): DistanceResult {
    const ip = Intersection.intersectSegment2Segment(seg1, seg2);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])]; // distance = 0, closest point is the first point
    }

    // Seg1 and seg2 not intersected
    const dist_and_segment: DistanceResult[] = [];
    let dist_tmp: number, shortest_segment_tmp: Segment;
    [dist_tmp, shortest_segment_tmp] = point2segment(seg2.start, seg1);
    dist_and_segment.push([dist_tmp, shortest_segment_tmp.reverse()]);
    [dist_tmp, shortest_segment_tmp] = point2segment(seg2.end, seg1);
    dist_and_segment.push([dist_tmp, shortest_segment_tmp.reverse()]);
    dist_and_segment.push(point2segment(seg1.start, seg2));
    dist_and_segment.push(point2segment(seg1.end, seg2));

    sort(dist_and_segment);
    return dist_and_segment[0];
}

/**
 * Calculates distance between shape and Planar Set of shapes
 * @param shape
 * @param set
 * @param min_stop
 */
export function shape2planarSet(shape: AnyShape, set: PlanarSet, min_stop = Number.POSITIVE_INFINITY): DistanceResult {
    let min_dist_and_segment: DistanceResult = [min_stop, new Segment()];
    if (isPlanarSet(set)) {
        // The min-max distance tree belongs to PlanarSet (ADR 0001, group 0), so the interval tree
        // is not bundled with the linear shapes
        min_dist_and_segment = set.distanceFrom(shape as PlanarSetShape, min_dist_and_segment, min_stop);
    }
    return min_dist_and_segment;
}

export function sort(dist_and_segment: DistanceResult[]): void {
    dist_and_segment.sort((d1, d2) => {
        if (LT(d1[0], d2[0])) {
            return -1;
        }
        if (GT(d1[0], d2[0])) {
            return 1;
        }
        return 0;
    });
}

// Each class takes its own set of shapes in distanceTo(); a pair it does not support gives undefined,
// as in 1.x. The casts to Measurable let one call site take any shape.
export function distance(shape1: AnyShape, shape2: AnyShape): DistanceResult {
    return (shape1 as Measurable).distanceTo(shape2);
}

export function distanceToArray(shape1: AnyShape, shapes: Iterable<AnyShape>): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const shape2 of shapes) {
        const [dist, shortest_segment] = (shape1 as Measurable).distanceTo(shape2);
        if (LT(dist, min_dist_and_segment[0])) {
            min_dist_and_segment = [dist, shortest_segment];
        }
    }
    return min_dist_and_segment;
}

/**
 * Calculate distance and shortest segment any shape and multiline
 * @param shape
 * @param multiline
 */
export function shape2multiline(shape: AnyShape, multiline: EdgeIterable): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const edge of multiline) {
        const [dist, shortest_segment] = distance(shape, edge.shape);
        if (LT(dist, min_dist_and_segment[0])) {
            min_dist_and_segment = [dist, shortest_segment];
        }
    }
    return min_dist_and_segment;
}

/**
 * Calculate distance and shortest segment between two multilines
 * @param multiline1
 * @param multiline2
 */
export function multiline2multiline(multiline1: EdgeIterable, multiline2: EdgeIterable): DistanceResult {
    let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
    for (const edge1 of multiline1) {
        for (const edge2 of multiline2) {
            const [dist, shortest_segment] = distance(edge1.shape, edge2.shape);
            if (LT(dist, min_dist_and_segment[0])) {
                min_dist_and_segment = [dist, shortest_segment];
            }
        }
    }
    return min_dist_and_segment;
}
