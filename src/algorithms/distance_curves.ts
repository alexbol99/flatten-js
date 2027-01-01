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
import type {DistanceResult, ToleranceOptions} from '../types';

/**
 * Calculate distance and shortest segment between point and circle
 * @param pt
 * @param circle
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function point2circle(pt: Point, circle: Circle, options?: ToleranceOptions): DistanceResult {
    const [dist2center] = pt.distanceTo(circle.pc, options);
    if (EQ_0(dist2center, options)) {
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
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function point2arc(pt: Point, arc: Arc, options?: ToleranceOptions): DistanceResult {
    const circle = new Circle(arc.pc, arc.r);
    const dist_and_segment: DistanceResult[] = [];
    const [, shortest_segment] = point2circle(pt, circle, options);
    if (shortest_segment.end.on(arc, options)) {
        dist_and_segment.push(point2circle(pt, circle, options));
    }
    dist_and_segment.push(point2point(pt, arc.start, options));
    dist_and_segment.push(point2point(pt, arc.end, options));

    sort(dist_and_segment, options);

    return dist_and_segment[0];
}

/**
 * Calculate distance and shortest segment between segment and circle
 * @param seg
 * @param circle
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function segment2circle(seg: Segment, circle: Circle, options?: ToleranceOptions): DistanceResult {
    /* Case 1 Segment and circle intersected. Return the first point and zero distance */
    const ip = seg.intersect(circle, options);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // No intersection between segment and circle

    /* Degenerated case of zero-length segment: no line passes through it, measure from its start point */
    if (seg.isZeroLength(options)) {
        return point2circle(seg.start, circle, options);
    }

    /* Case 2. Distance to projection of center point to line bigger than radius
     * And projection point belong to segment
     * Then measure again distance from projection to circle and return it */
    const line = new Line(seg.ps, seg.pe, options);
    const [dist, shortest_segment] = point2line(circle.pc, line, options);
    if (GE(dist, circle.r, options) && shortest_segment.end.on(seg, options)) {
        return point2circle(shortest_segment.end, circle, options);
    }
    /* Case 3. Otherwise closest point is one of the end points of the segment */
    else {
        const [dist_from_start, shortest_segment_from_start] = point2circle(seg.start, circle, options);
        const [dist_from_end, shortest_segment_from_end] = point2circle(seg.end, circle, options);
        return LT(dist_from_start, dist_from_end, options)
            ? [dist_from_start, shortest_segment_from_start]
            : [dist_from_end, shortest_segment_from_end];
    }
}

/**
 * Calculate distance and shortest segment between segment and arc
 * @param seg
 * @param arc
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function segment2arc(seg: Segment, arc: Arc, options?: ToleranceOptions): DistanceResult {
    /* Case 1 Segment and arc intersected. Return the first point and zero distance */
    const ip = seg.intersect(arc, options);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // No intersection between segment and arc

    /* Degenerated case of zero-length segment: no line passes through it, measure from its start point */
    if (seg.isZeroLength(options)) {
        return point2arc(seg.start, arc, options);
    }

    const line = new Line(seg.ps, seg.pe, options);
    const circle = new Circle(arc.pc, arc.r);

    /* Case 2. Distance to projection of center point to line bigger than radius AND
     * projection point belongs to segment AND
     * distance from projection point to circle belongs to arc  =>
     * return this distance from projection to circle */
    const [dist_from_center, shortest_segment_from_center] = point2line(circle.pc, line, options);
    if (GE(dist_from_center, circle.r, options) && shortest_segment_from_center.end.on(seg, options)) {
        const [dist_from_projection, shortest_segment_from_projection] = point2circle(
            shortest_segment_from_center.end,
            circle,
            options
        );
        if (shortest_segment_from_projection.end.on(arc, options)) {
            return [dist_from_projection, shortest_segment_from_projection];
        }
    }
    /* Case 3. Otherwise closest point is one of the end points of the segment */
    const dist_and_segment: DistanceResult[] = [];
    dist_and_segment.push(point2arc(seg.start, arc, options));
    dist_and_segment.push(point2arc(seg.end, arc, options));

    let dist_tmp: number, segment_tmp: Segment;
    [dist_tmp, segment_tmp] = point2segment(arc.start, seg, options);
    dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);

    [dist_tmp, segment_tmp] = point2segment(arc.end, seg, options);
    dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);

    sort(dist_and_segment, options);
    return dist_and_segment[0];
}

/**
 * Points where the line through the center of a circle crosses it. There are two of them, but a circle
 * with radius shorter than the tolerance gives one, and a circle with radius equal to the tolerance may give
 * none: then its center stands for the circle.
 * @param line - line through the center
 * @param circle
 * @param options - comparison options, see {@link ToleranceOptions}
 */
function pointsOnCenterLine(line: Line, circle: Circle, options?: ToleranceOptions): Point[] {
    const ip = line.intersect(circle, options);
    return ip.length > 0 ? ip : [circle.pc];
}

/**
 * Calculate distance and shortest segment between two circles
 * @param circle1
 * @param circle2
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function circle2circle(circle1: Circle, circle2: Circle, options?: ToleranceOptions): DistanceResult {
    const ip = circle1.intersect(circle2, options);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    // Case 1. Concentric circles. Convert to arcs and take distance between two arc starts
    if (circle1.pc.equalTo(circle2.pc, options)) {
        const arc1 = circle1.toArc();
        const arc2 = circle2.toArc();
        return point2point(arc1.start, arc2.start, options);
    } else {
        // Case 2. Not concentric circles
        const line = new Line(circle1.pc, circle2.pc, options);
        const ip1 = pointsOnCenterLine(line, circle1, options);
        const ip2 = pointsOnCenterLine(line, circle2, options);

        const dist_and_segment: DistanceResult[] = [];

        for (const pt1 of ip1) {
            for (const pt2 of ip2) {
                dist_and_segment.push(point2point(pt1, pt2, options));
            }
        }

        sort(dist_and_segment, options);
        return dist_and_segment[0];
    }
}

/**
 * Calculate distance and shortest segment between two circles
 * @param circle
 * @param line
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function circle2line(circle: Circle, line: Line, options?: ToleranceOptions): DistanceResult {
    const ip = circle.intersect(line, options);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    const [, shortest_segment_from_center] = point2line(circle.pc, line, options);
    const [dist, shortest_segment] = point2circle(shortest_segment_from_center.end, circle, options);
    return [dist, shortest_segment.reverse()];
}

/**
 * Calculate distance and shortest segment between arc and line
 * @param arc
 * @param line
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment (started at arc, ended at line)
 */
export function arc2line(arc: Arc, line: Line, options?: ToleranceOptions): DistanceResult {
    /* Case 1 Line and arc intersected. Return the first point and zero distance */
    const ip = line.intersect(arc, options);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    const circle = new Circle(arc.center, arc.r);

    /* Case 2. Circle lies on one side of the line AND
     * the point of the circle nearest to the line belongs to the arc =>
     * return the distance from this point to the line */
    const [dist_from_center, shortest_segment_from_center] = point2line(circle.pc, line, options);
    if (GE(dist_from_center, circle.r, options)) {
        const [dist_from_projection, shortest_segment_from_projection] = point2circle(
            shortest_segment_from_center.end,
            circle,
            options
        );
        if (shortest_segment_from_projection.end.on(arc, options)) {
            return [dist_from_projection, shortest_segment_from_projection.reverse()];
        }
    }

    /* Case 3. Otherwise the closest point is one of the end points of the arc.
     * In 1.x this case was missed when the circle lies on one side of the line (it returned undefined,
     * and arc.distanceTo(line) threw a TypeError) */
    const dist_and_segment: DistanceResult[] = [];
    dist_and_segment.push(point2line(arc.start, line, options));
    dist_and_segment.push(point2line(arc.end, line, options));

    sort(dist_and_segment, options);
    return dist_and_segment[0];
}

/**
 * Calculate distance and shortest segment between arc and circle
 * @param arc
 * @param circle2
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function arc2circle(arc: Arc, circle2: Circle, options?: ToleranceOptions): DistanceResult {
    const ip = arc.intersect(circle2, options);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    const circle1 = new Circle(arc.center, arc.r);

    const [dist, shortest_segment] = circle2circle(circle1, circle2, options);
    if (shortest_segment.start.on(arc, options)) {
        return [dist, shortest_segment];
    } else {
        const dist_and_segment: DistanceResult[] = [];

        dist_and_segment.push(point2circle(arc.start, circle2, options));
        dist_and_segment.push(point2circle(arc.end, circle2, options));

        sort(dist_and_segment, options);

        return dist_and_segment[0];
    }
}

/**
 * Calculate distance and shortest segment between two arcs
 * @param arc1
 * @param arc2
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns distance and shortest segment
 */
export function arc2arc(arc1: Arc, arc2: Arc, options?: ToleranceOptions): DistanceResult {
    const ip = arc1.intersect(arc2, options);
    if (ip.length > 0) {
        return [0, new Segment(ip[0], ip[0])];
    }

    const circle1 = new Circle(arc1.center, arc1.r);
    const circle2 = new Circle(arc2.center, arc2.r);

    const [dist, shortest_segment] = circle2circle(circle1, circle2, options);
    if (shortest_segment.start.on(arc1, options) && shortest_segment.end.on(arc2, options)) {
        return [dist, shortest_segment];
    } else {
        const dist_and_segment: DistanceResult[] = [];

        let dist_tmp: number, segment_tmp: Segment;

        [dist_tmp, segment_tmp] = point2arc(arc1.start, arc2, options);
        if (segment_tmp.end.on(arc2, options)) {
            dist_and_segment.push([dist_tmp, segment_tmp]);
        }

        [dist_tmp, segment_tmp] = point2arc(arc1.end, arc2, options);
        if (segment_tmp.end.on(arc2, options)) {
            dist_and_segment.push([dist_tmp, segment_tmp]);
        }

        [dist_tmp, segment_tmp] = point2arc(arc2.start, arc1, options);
        if (segment_tmp.end.on(arc1, options)) {
            dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);
        }

        [dist_tmp, segment_tmp] = point2arc(arc2.end, arc1, options);
        if (segment_tmp.end.on(arc1, options)) {
            dist_and_segment.push([dist_tmp, segment_tmp.reverse()]);
        }

        [dist_tmp, segment_tmp] = point2point(arc1.start, arc2.start, options);
        dist_and_segment.push([dist_tmp, segment_tmp]);

        [dist_tmp, segment_tmp] = point2point(arc1.start, arc2.end, options);
        dist_and_segment.push([dist_tmp, segment_tmp]);

        [dist_tmp, segment_tmp] = point2point(arc1.end, arc2.start, options);
        dist_and_segment.push([dist_tmp, segment_tmp]);

        [dist_tmp, segment_tmp] = point2point(arc1.end, arc2.end, options);
        dist_and_segment.push([dist_tmp, segment_tmp]);

        sort(dist_and_segment, options);

        return dist_and_segment[0];
    }
}
