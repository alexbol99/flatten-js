// Distance pair functions of the curves group (Circle, Arc), ADR 0001 group 2.
// The Distance object (distance.ts) re-exports them.

import {point2point, point2line, point2segment, sort} from './distance_linear';
import {Segment} from '../shapes/segment';
import {Vector} from '../math/vector';
import {Line} from '../shapes/line';
import {Circle} from '../shapes/circle';
import {EQ_0, GE, LT} from '../utils/utils';
import type {Arc} from '../shapes/arc';
import type {Point} from '../shapes/point';
import type {DistanceResult} from '../types';

/**
 * Calculate distance and shortest segment between point and circle
 * @param pt
 * @param circle
 * @returns distance and shortest segment
 */
export function point2circle(pt: Point, circle: Circle): DistanceResult {
    const [dist2center] = pt.distanceTo(circle.pc);
    if (EQ_0(dist2center)) {
        return [circle.r, new Segment(pt, circle.toArc().start)];
    } else {
        const dist = Math.abs(dist2center - circle.r);
        const v = new Vector(circle.pc, pt).normalize().multiply(circle.r);
        const closest_point = circle.pc.translate(v);
        return [dist, new Segment(pt, closest_point)];
    }
}

/**
 * Calculate distance and shortest segment between point and arc
 * @param pt
 * @param arc
 * @returns distance and shortest segment
 */
export function point2arc(pt: Point, arc: Arc): DistanceResult {
    const circle = new Circle(arc.pc, arc.r);
    const dist_and_segment: DistanceResult[] = [];
    const [, shortest_segment] = point2circle(pt, circle);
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
 * @returns distance and shortest segment
 */
export function segment2circle(seg: Segment, circle: Circle): DistanceResult {
    /* Case 1 Segment and circle intersected. Return the first point and zero distance */
    const ip = seg.intersect(circle);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // No intersection between segment and circle

    /* Degenerated case of zero-length segment: no line passes through it, measure from its start point */
    if (seg.isZeroLength()) {
        return point2circle(seg.start, circle);
    }

    /* Case 2. Distance to projection of center point to line bigger than radius
     * And projection point belong to segment
     * Then measure again distance from projection to circle and return it */
    const line = new Line(seg.ps, seg.pe);
    const [dist, shortest_segment] = point2line(circle.pc, line);
    if (GE(dist, circle.r) && shortest_segment.end.on(seg)) {
        return point2circle(shortest_segment.end, circle);
    }
    /* Case 3. Otherwise closest point is one of the end points of the segment */
    else {
        const [dist_from_start, shortest_segment_from_start] = point2circle(seg.start, circle);
        const [dist_from_end, shortest_segment_from_end] = point2circle(seg.end, circle);
        return LT(dist_from_start, dist_from_end)
            ? [dist_from_start, shortest_segment_from_start]
            : [dist_from_end, shortest_segment_from_end];
    }
}

/**
 * Calculate distance and shortest segment between segment and arc
 * @param seg
 * @param arc
 * @returns distance and shortest segment
 */
export function segment2arc(seg: Segment, arc: Arc): DistanceResult {
    /* Case 1 Segment and arc intersected. Return the first point and zero distance */
    const ip = seg.intersect(arc);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // No intersection between segment and arc

    /* Degenerated case of zero-length segment: no line passes through it, measure from its start point */
    if (seg.isZeroLength()) {
        return point2arc(seg.start, arc);
    }

    const line = new Line(seg.ps, seg.pe);
    const circle = new Circle(arc.pc, arc.r);

    /* Case 2. Distance to projection of center point to line bigger than radius AND
     * projection point belongs to segment AND
     * distance from projection point to circle belongs to arc  =>
     * return this distance from projection to circle */
    const [dist_from_center, shortest_segment_from_center] = point2line(circle.pc, line);
    if (GE(dist_from_center, circle.r) && shortest_segment_from_center.end.on(seg)) {
        const [dist_from_projection, shortest_segment_from_projection] = point2circle(
            shortest_segment_from_center.end,
            circle
        );
        if (shortest_segment_from_projection.end.on(arc)) {
            return [dist_from_projection, shortest_segment_from_projection];
        }
    }
    /* Case 3. Otherwise closest point is one of the end points of the segment */
    const dist_and_segment: DistanceResult[] = [];
    dist_and_segment.push(point2arc(seg.start, arc));
    dist_and_segment.push(point2arc(seg.end, arc));

    let dist_tmp: number, segment_tmp: Segment;
    [dist_tmp, segment_tmp] = point2segment(arc.start, seg);
    dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);

    [dist_tmp, segment_tmp] = point2segment(arc.end, seg);
    dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);

    sort(dist_and_segment);
    return dist_and_segment[0];
}

/**
 * Points where the line through the center of a circle crosses it. There are two of them, but a circle
 * with radius shorter than the tolerance gives one, and a circle with radius equal to the tolerance may give
 * none: then its center stands for the circle.
 * @param line - line through the center
 * @param circle
 */
function pointsOnCenterLine(line: Line, circle: Circle): Point[] {
    const ip = line.intersect(circle);
    return ip.length > 0 ? ip : [circle.pc];
}

/**
 * Calculate distance and shortest segment between two circles
 * @param circle1
 * @param circle2
 * @returns distance and shortest segment
 */
export function circle2circle(circle1: Circle, circle2: Circle): DistanceResult {
    const ip = circle1.intersect(circle2);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // Case 1. Concentric circles. Convert to arcs and take distance between two arc starts
    if (circle1.pc.equalTo(circle2.pc)) {
        const arc1 = circle1.toArc();
        const arc2 = circle2.toArc();
        return point2point(arc1.start, arc2.start);
    } else {
        // Case 2. Not concentric circles
        const line = new Line(circle1.pc, circle2.pc);
        const ip1 = pointsOnCenterLine(line, circle1);
        const ip2 = pointsOnCenterLine(line, circle2);

        const dist_and_segment: DistanceResult[] = [];

        for (const pt1 of ip1) {
            for (const pt2 of ip2) {
                dist_and_segment.push(point2point(pt1, pt2));
            }
        }

        sort(dist_and_segment);
        return dist_and_segment[0];
    }
}

/**
 * Calculate distance and shortest segment between two circles
 * @param circle
 * @param line
 * @returns distance and shortest segment
 */
export function circle2line(circle: Circle, line: Line): DistanceResult {
    const ip = circle.intersect(line);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    const [, shortest_segment_from_center] = point2line(circle.pc, line);
    const [dist, shortest_segment] = point2circle(shortest_segment_from_center.end, circle);
    return [dist, shortest_segment.reverse()];
}

/**
 * Calculate distance and shortest segment between arc and line
 * @param arc
 * @param line
 * @returns distance and shortest segment (started at arc, ended at line)
 */
export function arc2line(arc: Arc, line: Line): DistanceResult {
    /* Case 1 Line and arc intersected. Return the first point and zero distance */
    const ip = line.intersect(arc);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    const circle = new Circle(arc.center, arc.r);

    /* Case 2. Circle lies on one side of the line AND
     * the point of the circle nearest to the line belongs to the arc =>
     * return the distance from this point to the line */
    const [dist_from_center, shortest_segment_from_center] = point2line(circle.pc, line);
    if (GE(dist_from_center, circle.r)) {
        const [dist_from_projection, shortest_segment_from_projection] = point2circle(
            shortest_segment_from_center.end,
            circle
        );
        if (shortest_segment_from_projection.end.on(arc)) {
            return [dist_from_projection, shortest_segment_from_projection.reverse()];
        }
    }

    /* Case 3. Otherwise the closest point is one of the end points of the arc.
     * In 1.x this case was missed when the circle lies on one side of the line (it returned undefined,
     * and arc.distanceTo(line) threw a TypeError) */
    const dist_and_segment: DistanceResult[] = [];
    dist_and_segment.push(point2line(arc.start, line));
    dist_and_segment.push(point2line(arc.end, line));

    sort(dist_and_segment);
    return dist_and_segment[0];
}

/**
 * Calculate distance and shortest segment between arc and circle
 * @param arc
 * @param circle2
 * @returns distance and shortest segment
 */
export function arc2circle(arc: Arc, circle2: Circle): DistanceResult {
    const ip = arc.intersect(circle2);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    const circle1 = new Circle(arc.center, arc.r);

    const [dist, shortest_segment] = circle2circle(circle1, circle2);
    if (shortest_segment.start.on(arc)) {
        return [dist, shortest_segment];
    } else {
        const dist_and_segment: DistanceResult[] = [];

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
 * @returns distance and shortest segment
 */
export function arc2arc(arc1: Arc, arc2: Arc): DistanceResult {
    const ip = arc1.intersect(arc2);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    const circle1 = new Circle(arc1.center, arc1.r);
    const circle2 = new Circle(arc2.center, arc2.r);

    const [dist, shortest_segment] = circle2circle(circle1, circle2);
    if (shortest_segment.start.on(arc1) && shortest_segment.end.on(arc2)) {
        return [dist, shortest_segment];
    } else {
        const dist_and_segment: DistanceResult[] = [];

        let dist_tmp: number, segment_tmp: Segment;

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
