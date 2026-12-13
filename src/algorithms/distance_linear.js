'use strict';

import * as Intersection from './intersection_linear';
import {Segment} from '../classes/segment';
import {Vector} from '../classes/vector';
import {isPlanarSet} from '../utils/kind';
import {GT, GE, LT} from '../utils/utils';

/**
 * Calculate distance and shortest segment between points
 * @param pt1
 * @param pt2
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function point2point(pt1, pt2) {
    return pt1.distanceTo(pt2);
}

/**
 * Calculate distance and shortest segment between point and line
 * @param pt
 * @param line
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function point2line(pt, line) {
    let closest_point = pt.projectionOn(line);
    let vec = new Vector(pt, closest_point);
    return [vec.length, new Segment(pt, closest_point)];
}

/**
 * Calculate distance and shortest segment between point and segment
 * @param pt
 * @param segment
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function point2segment(pt, segment) {
    /* Degenerated case of zero-length segment */
    if (segment.start.equalTo(segment.end)) {
        return point2point(pt, segment.start);
    }

    let v_seg = new Vector(segment.start, segment.end);
    let v_ps2pt = new Vector(segment.start, pt);
    let v_pe2pt = new Vector(segment.end, pt);
    let start_sp = v_seg.dot(v_ps2pt);
    /* dot product v_seg * v_ps2pt */
    let end_sp = -v_seg.dot(v_pe2pt);
    /* minus dot product v_seg * v_pe2pt */

    let dist;
    let closest_point;
    if (GE(start_sp, 0) && GE(end_sp, 0)) {
        /* point inside segment scope */
        let v_unit = segment.tangentInStart(); // new Vector(v_seg.x / this.length, v_seg.y / this.length);
        /* unit vector ||v_unit|| = 1 */
        dist = Math.abs(v_unit.cross(v_ps2pt));
        /* dist = abs(v_unit x v_ps2pt) */
        closest_point = segment.start.translate(v_unit.multiply(v_unit.dot(v_ps2pt)));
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
 * @returns {[number, Segment]}
 */
export function segment2line(seg, line) {
    let ip = seg.intersect(line);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])]; // distance = 0, closest point is the first point
    }
    let dist_and_segment = [];
    dist_and_segment.push(point2line(seg.start, line));
    dist_and_segment.push(point2line(seg.end, line));

    sort(dist_and_segment);
    return dist_and_segment[0];
}

/**
 * Calculate distance and shortest segment between two segments
 * @param seg1
 * @param seg2
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function segment2segment(seg1, seg2) {
    let ip = Intersection.intersectSegment2Segment(seg1, seg2);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])]; // distance = 0, closest point is the first point
    }

    // Seg1 and seg2 not intersected
    let dist_and_segment = [];
    let dist_tmp, shortest_segment_tmp;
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
 * @param {PlanarSet} set
 * @param {Number} min_stop
 * @returns {*}
 */
export function shape2planarSet(shape, set, min_stop = Number.POSITIVE_INFINITY) {
    let min_dist_and_segment = [min_stop, new Segment()];
    if (isPlanarSet(set)) {
        // The min-max distance tree belongs to PlanarSet (ADR 0001, group 0), so the interval tree
        // is not bundled with the linear shapes
        min_dist_and_segment = set.distanceFrom(shape, min_dist_and_segment, min_stop);
    }
    return min_dist_and_segment;
}

export function sort(dist_and_segment) {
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

export function distance(shape1, shape2) {
    return shape1.distanceTo(shape2);
}

export function distanceToArray(shape1, shapes) {
    let min_dist_and_segment = [Number.POSITIVE_INFINITY, new Segment()];
    for (let shape2 of shapes) {
        let [dist, shortest_segment] = shape1.distanceTo(shape2);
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
 * @returns {[number, Segment]}
 */
export function shape2multiline(shape, multiline) {
    let min_dist_and_segment = [Number.POSITIVE_INFINITY, new Segment()];
    for (let edge of multiline) {
        let [dist, shortest_segment] = distance(shape, edge.shape);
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
 * @returns {[number, Segment]}
 */
export function multiline2multiline(multiline1, multiline2) {
    let min_dist_and_segment = [Number.POSITIVE_INFINITY, new Segment()];
    for (let edge1 of multiline1) {
        for (let edge2 of multiline2) {
            let [dist, shortest_segment] = distance(edge1.shape, edge2.shape);
            if (LT(dist, min_dist_and_segment[0])) {
                min_dist_and_segment = [dist, shortest_segment];
            }
        }
    }
    return min_dist_and_segment;
}
