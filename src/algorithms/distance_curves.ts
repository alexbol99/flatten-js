'use strict';

// Distance pair functions of the curves group (Circle, Arc), ADR 0001 group 2.
// The Distance object (distance.js) re-exports them.

import {point2point, point2line, point2segment, sort} from './distance_linear';
import {Segment} from '../classes/segment';
import {Vector} from '../classes/vector';
import {Line} from '../classes/line';
import {Circle} from '../classes/circle';
import {EQ_0, GE, LT} from '../utils/utils';

/**
 * Calculate distance and shortest segment between point and circle
 * @param pt
 * @param circle
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function point2circle(pt, circle) {
    let [dist2center, shortest_dist] = pt.distanceTo(circle.center);
    if (EQ_0(dist2center)) {
        return [circle.r, new Segment(pt, circle.toArc().start)];
    } else {
        let dist = Math.abs(dist2center - circle.r);
        let v = new Vector(circle.pc, pt).normalize().multiply(circle.r);
        let closest_point = circle.pc.translate(v);
        return [dist, new Segment(pt, closest_point)];
    }
}

/**
 * Calculate distance and shortest segment between point and arc
 * @param pt
 * @param arc
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function point2arc(pt, arc) {
    let circle = new Circle(arc.pc, arc.r);
    let dist_and_segment = [];
    let dist, shortest_segment;
    [dist, shortest_segment] = point2circle(pt, circle);
    if (shortest_segment.end.on(arc)) {
        dist_and_segment.push(point2circle(pt, circle));
    }
    dist_and_segment.push(point2point(pt, arc.start));
    dist_and_segment.push(point2point(pt, arc.end));

    sort(dist_and_segment);

    return dist_and_segment[0];
}

/**
 * Calculate distance and shortest segment between segment and circle
 * @param seg
 * @param circle
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function segment2circle(seg, circle) {
    /* Case 1 Segment and circle intersected. Return the first point and zero distance */
    let ip = seg.intersect(circle);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // No intersection between segment and circle

    /* Case 2. Distance to projection of center point to line bigger than radius
     * And projection point belong to segment
     * Then measure again distance from projection to circle and return it */
    let line = new Line(seg.ps, seg.pe);
    let [dist, shortest_segment] = point2line(circle.center, line);
    if (GE(dist, circle.r) && shortest_segment.end.on(seg)) {
        return point2circle(shortest_segment.end, circle);
    }
    /* Case 3. Otherwise closest point is one of the end points of the segment */
    else {
        let [dist_from_start, shortest_segment_from_start] = point2circle(seg.start, circle);
        let [dist_from_end, shortest_segment_from_end] = point2circle(seg.end, circle);
        return LT(dist_from_start, dist_from_end)
            ? [dist_from_start, shortest_segment_from_start]
            : [dist_from_end, shortest_segment_from_end];
    }
}

/**
 * Calculate distance and shortest segment between segment and arc
 * @param seg
 * @param arc
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function segment2arc(seg, arc) {
    /* Case 1 Segment and arc intersected. Return the first point and zero distance */
    let ip = seg.intersect(arc);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // No intersection between segment and arc
    let line = new Line(seg.ps, seg.pe);
    let circle = new Circle(arc.pc, arc.r);

    /* Case 2. Distance to projection of center point to line bigger than radius AND
     * projection point belongs to segment AND
     * distance from projection point to circle belongs to arc  =>
     * return this distance from projection to circle */
    let [dist_from_center, shortest_segment_from_center] = point2line(circle.center, line);
    if (GE(dist_from_center, circle.r) && shortest_segment_from_center.end.on(seg)) {
        let [dist_from_projection, shortest_segment_from_projection] = point2circle(
            shortest_segment_from_center.end,
            circle
        );
        if (shortest_segment_from_projection.end.on(arc)) {
            return [dist_from_projection, shortest_segment_from_projection];
        }
    }
    /* Case 3. Otherwise closest point is one of the end points of the segment */
    let dist_and_segment = [];
    dist_and_segment.push(point2arc(seg.start, arc));
    dist_and_segment.push(point2arc(seg.end, arc));

    let dist_tmp, segment_tmp;
    [dist_tmp, segment_tmp] = point2segment(arc.start, seg);
    dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);

    [dist_tmp, segment_tmp] = point2segment(arc.end, seg);
    dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);

    sort(dist_and_segment);
    return dist_and_segment[0];
}

/**
 * Calculate distance and shortest segment between two circles
 * @param circle1
 * @param circle2
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function circle2circle(circle1, circle2) {
    let ip = circle1.intersect(circle2);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // Case 1. Concentric circles. Convert to arcs and take distance between two arc starts
    if (circle1.center.equalTo(circle2.center)) {
        let arc1 = circle1.toArc();
        let arc2 = circle2.toArc();
        return point2point(arc1.start, arc2.start);
    } else {
        // Case 2. Not concentric circles
        let line = new Line(circle1.center, circle2.center);
        let ip1 = line.intersect(circle1);
        let ip2 = line.intersect(circle2);

        let dist_and_segment = [];

        dist_and_segment.push(point2point(ip1[0], ip2[0]));
        dist_and_segment.push(point2point(ip1[0], ip2[1]));
        dist_and_segment.push(point2point(ip1[1], ip2[0]));
        dist_and_segment.push(point2point(ip1[1], ip2[1]));

        sort(dist_and_segment);
        return dist_and_segment[0];
    }
}

/**
 * Calculate distance and shortest segment between two circles
 * @param circle
 * @param line
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function circle2line(circle, line) {
    let ip = circle.intersect(line);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    let [dist_from_center, shortest_segment_from_center] = point2line(circle.center, line);
    let [dist, shortest_segment] = point2circle(shortest_segment_from_center.end, circle);
    shortest_segment = shortest_segment.reverse();
    return [dist, shortest_segment];
}

/**
 * Calculate distance and shortest segment between arc and line
 * @param arc
 * @param line
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function arc2line(arc, line) {
    /* Case 1 Line and arc intersected. Return the first point and zero distance */
    let ip = line.intersect(arc);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    let circle = new Circle(arc.center, arc.r);

    /* Case 2. Distance to projection of center point to line bigger than radius AND
     * projection point belongs to segment AND
     * distance from projection point to circle belongs to arc  =>
     * return this distance from projection to circle */
    let [dist_from_center, shortest_segment_from_center] = point2line(circle.center, line);
    if (GE(dist_from_center, circle.r)) {
        let [dist_from_projection, shortest_segment_from_projection] = point2circle(
            shortest_segment_from_center.end,
            circle
        );
        if (shortest_segment_from_projection.end.on(arc)) {
            return [dist_from_projection, shortest_segment_from_projection];
        }
    } else {
        let dist_and_segment = [];
        dist_and_segment.push(point2line(arc.start, line));
        dist_and_segment.push(point2line(arc.end, line));

        sort(dist_and_segment);
        return dist_and_segment[0];
    }
}

/**
 * Calculate distance and shortest segment between arc and circle
 * @param arc
 * @param circle2
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function arc2circle(arc, circle2) {
    let ip = arc.intersect(circle2);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    let circle1 = new Circle(arc.center, arc.r);

    let [dist, shortest_segment] = circle2circle(circle1, circle2);
    if (shortest_segment.start.on(arc)) {
        return [dist, shortest_segment];
    } else {
        let dist_and_segment = [];

        dist_and_segment.push(point2circle(arc.start, circle2));
        dist_and_segment.push(point2circle(arc.end, circle2));

        sort(dist_and_segment);

        return dist_and_segment[0];
    }
}

/**
 * Calculate distance and shortest segment between two arcs
 * @param arc1
 * @param arc2
 * @returns {[number, Segment]} - distance and shortest segment
 */
export function arc2arc(arc1, arc2) {
    let ip = arc1.intersect(arc2);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    let circle1 = new Circle(arc1.center, arc1.r);
    let circle2 = new Circle(arc2.center, arc2.r);

    let [dist, shortest_segment] = circle2circle(circle1, circle2);
    if (shortest_segment.start.on(arc1) && shortest_segment.end.on(arc2)) {
        return [dist, shortest_segment];
    } else {
        let dist_and_segment = [];

        let dist_tmp, segment_tmp;

        [dist_tmp, segment_tmp] = point2arc(arc1.start, arc2);
        if (segment_tmp.end.on(arc2)) {
            dist_and_segment.push([dist_tmp, segment_tmp]);
        }

        [dist_tmp, segment_tmp] = point2arc(arc1.end, arc2);
        if (segment_tmp.end.on(arc2)) {
            dist_and_segment.push([dist_tmp, segment_tmp]);
        }

        [dist_tmp, segment_tmp] = point2arc(arc2.start, arc1);
        if (segment_tmp.end.on(arc1)) {
            dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);
        }

        [dist_tmp, segment_tmp] = point2arc(arc2.end, arc1);
        if (segment_tmp.end.on(arc1)) {
            dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);
        }

        [dist_tmp, segment_tmp] = point2point(arc1.start, arc2.start);
        dist_and_segment.push([dist_tmp, segment_tmp]);

        [dist_tmp, segment_tmp] = point2point(arc1.start, arc2.end);
        dist_and_segment.push([dist_tmp, segment_tmp]);

        [dist_tmp, segment_tmp] = point2point(arc1.end, arc2.start);
        dist_and_segment.push([dist_tmp, segment_tmp]);

        [dist_tmp, segment_tmp] = point2point(arc1.end, arc2.end);
        dist_and_segment.push([dist_tmp, segment_tmp]);

        sort(dist_and_segment);

        return dist_and_segment[0];
    }
}
