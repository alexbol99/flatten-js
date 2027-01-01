import {Line} from '../shapes/line';
import {Point} from '../shapes/point';
import {Segment} from '../shapes/segment';
import {Vector} from '../math/vector';
import {EQ_0, GE, LE} from '../utils/utils';
import type {Ray} from '../shapes/ray';
import type {ToleranceOptions} from '../types';

/**
 * Anything with <code>xmin..ymax</code>: a {@link Box}, a {@link Rect} or a plain object.
 * The box pair functions take it, so a bounding box (a drawing area) works as well as a rectangle shape.
 */
export interface BoxLike {
    /** Minimal x coordinate */
    xmin: number;
    /** Minimal y coordinate */
    ymin: number;
    /** Maximal x coordinate */
    xmax: number;
    /** Maximal y coordinate */
    ymax: number;
}

export function intersectLine2Line(line1: Line, line2: Line, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];

    const [A1, B1, C1] = line1.standard;
    const [A2, B2, C2] = line2.standard;

    /* Cramer's rule */
    const det = A1 * B2 - B1 * A2;
    const detX = C1 * B2 - B1 * C2;
    const detY = A1 * C2 - C1 * A2;

    if (!EQ_0(det, options)) {
        let x: number, y: number;

        if (B1 === 0) {
            // vertical line x  = C1/A1, where A1 == +1 or -1
            x = C1 / A1;
            y = detY / det;
        } else if (B2 === 0) {
            // vertical line x = C2/A2, where A2 = +1 or -1
            x = C2 / A2;
            y = detY / det;
        } else if (A1 === 0) {
            // horizontal line y = C1/B1, where B1 = +1 or -1
            x = detX / det;
            y = C1 / B1;
        } else if (A2 === 0) {
            // horizontal line y = C2/B2, where B2 = +1 or -1
            x = detX / det;
            y = C2 / B2;
        } else {
            x = detX / det;
            y = detY / det;
        }

        ip.push(new Point(x, y));
    }

    return ip;
}

/**
 * Sides of an axis-aligned box as four segments, counterclockwise from the lower left corner
 * (the order of 1.x <code>Box.toSegments()</code>). Works on anything with <code>xmin..ymax</code>:
 * a {@link Box}, a {@link Rect} or a plain object, so the box pair functions accept a bounding box
 * (a drawing area in <code>Line.svg(box)</code>) as well as a rectangle shape.
 * @param box
 */
export function boxToSegments(box: BoxLike): [Segment, Segment, Segment, Segment] {
    const p0 = new Point(box.xmin, box.ymin);
    const p1 = new Point(box.xmax, box.ymin);
    const p2 = new Point(box.xmax, box.ymax);
    const p3 = new Point(box.xmin, box.ymax);
    return [new Segment(p0, p1), new Segment(p1, p2), new Segment(p2, p3), new Segment(p3, p0)];
}

export function intersectLine2Box(line: Line, box: BoxLike, options?: ToleranceOptions): Point[] {
    const ips: Point[] = [];
    for (const seg of boxToSegments(box)) {
        ips.push(...intersectSegment2Line(seg, line, options));
    }
    // A line through a box corner hits two adjacent sides at the same point
    return uniquePoints(ips, options);
}

export function intersectSegment2Line(seg: Segment, line: Line, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];

    // Boundary cases
    if (seg.ps.on(line, options)) {
        ip.push(seg.ps);
    }
    // If both ends lay on line, return two intersection points
    if (seg.pe.on(line, options) && !seg.isZeroLength(options)) {
        ip.push(seg.pe);
    }

    if (ip.length > 0) {
        return ip; // done, intersection found
    }

    // If zero-length segment and nothing found, return no intersections
    if (seg.isZeroLength(options)) {
        return ip;
    }

    // Not a boundary case, check if both points are on the same side and
    // hence there is no intersection
    if (
        (seg.ps.leftTo(line, options) && seg.pe.leftTo(line, options)) ||
        (!seg.ps.leftTo(line, options) && !seg.pe.leftTo(line, options))
    ) {
        return ip;
    }

    // Calculate intersection between lines
    const line1 = new Line(seg.ps, seg.pe, options);
    return intersectLine2Line(line1, line, options);
}

export function intersectSegment2Segment(seg1: Segment, seg2: Segment, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];

    // Special case of seg1 zero length
    if (seg1.isZeroLength(options)) {
        if (seg1.ps.on(seg2, options)) {
            ip.push(seg1.ps);
        }
        return ip;
    }

    // Special case of seg2 zero length
    if (seg2.isZeroLength(options)) {
        if (seg2.ps.on(seg1, options)) {
            ip.push(seg2.ps);
        }
        return ip;
    }

    // Neither seg1 nor seg2 is zero length
    const line1 = new Line(seg1.ps, seg1.pe, options);
    const line2 = new Line(seg2.ps, seg2.pe, options);

    // Check overlapping between segments in case of incidence.
    // If segments touching, add one point. If overlapping, add two points
    if (line1.incidentTo(line2, options)) {
        if (seg1.ps.on(seg2, options)) {
            ip.push(seg1.ps);
        }
        if (seg1.pe.on(seg2, options)) {
            ip.push(seg1.pe);
        }
        if (seg2.ps.on(seg1, options) && !seg2.ps.equalTo(seg1.ps, options) && !seg2.ps.equalTo(seg1.pe, options)) {
            ip.push(seg2.ps);
        }
        if (seg2.pe.on(seg1, options) && !seg2.pe.equalTo(seg1.ps, options) && !seg2.pe.equalTo(seg1.pe, options)) {
            ip.push(seg2.pe);
        }
    } else if (line1.parallelTo(line2, options)) {
        const r = new Vector(seg1.ps, seg1.pe);
        const s = new Vector(seg2.ps, seg2.pe);
        const q_p = new Vector(seg1.ps, seg2.ps);
        const r_cross_s = r.cross(s);

        if (!EQ_0(r_cross_s, options)) {
            const t = q_p.cross(s) / r_cross_s;
            const u = q_p.cross(r) / r_cross_s;

            if (GE(t, 0, options) && LE(t, 1, options) && GE(u, 0, options) && LE(u, 1, options)) {
                const pt = snapToSegmentEndpoints(seg1.ps.translate(r.multiply(t)), seg1, seg2, options);
                if (pt) ip.push(pt);
            }
        }
    } else {
        /* not incident and not parallel - potential intersection */
        // Calculate intersection between lines
        const new_ip = intersectLine2Line(line1, line2, options);
        if (new_ip.length > 0) {
            if (isPointInSegmentBox(new_ip[0], seg1, options) && isPointInSegmentBox(new_ip[0], seg2, options)) {
                const pt = snapToSegmentEndpoints(new_ip[0], seg1, seg2, options);
                if (pt) ip.push(pt);
            }
        }
    }
    return ip;
}

/**
 * Snap the crossing point of the lines through two segments to an endpoint that lies on the other segment.
 * <code>equalTo()</code> compares x and y separately and two tolerances add up, so an endpoint equal to the point
 * may still be off the other segment: snapping to it would return a point off that segment (issue #329).
 * If no endpoint fits, the point itself is returned.
 * Returns undefined when the point is next to an endpoint and off one of the segments, i.e. past its end:
 * then the segments do not meet. Away from the endpoints a point off a segment is only a rounding error of
 * large coordinates (issue #55), so it is kept.
 * @param pt - crossing point, inside the boxes of both segments up to the tolerance
 * @param seg1
 * @param seg2
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function snapToSegmentEndpoints(
    pt: Point,
    seg1: Segment,
    seg2: Segment,
    options?: ToleranceOptions
): Point | undefined {
    let nearEnd = false;
    for (const [seg, other] of [
        [seg1, seg2],
        [seg2, seg1]
    ]) {
        for (const endpoint of [seg.ps, seg.pe]) {
            if (pt.equalTo(endpoint, options)) {
                if (endpoint.on(other, options)) return endpoint;
                nearEnd = true;
            }
        }
    }
    return nearEnd && !(pt.on(seg1, options) && pt.on(seg2, options)) ? undefined : pt;
}

export function isPointInSegmentBox(point: Point, segment: Segment, options?: ToleranceOptions): boolean {
    const box = segment.box;
    return (
        LE(point.x, box.xmax, options) &&
        GE(point.x, box.xmin, options) &&
        LE(point.y, box.ymax, options) &&
        GE(point.y, box.ymin, options)
    );
}

export function intersectSegment2Box(segment: Segment, box: BoxLike, options?: ToleranceOptions): Point[] {
    const ips: Point[] = [];
    for (const seg of boxToSegments(box)) {
        ips.push(...intersectSegment2Segment(seg, segment, options));
    }
    // Adjacent sides share a corner, so an intersection at a corner is found twice
    return uniquePoints(ips, options);
}

export function intersectBox2Box(box1: BoxLike, box2: BoxLike, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];
    const sides2 = boxToSegments(box2);
    for (const segment1 of boxToSegments(box1)) {
        for (const segment2 of sides2) {
            ip.push(...intersectSegment2Segment(segment1, segment2, options));
        }
    }
    // Box sides share corners, so touching corners are found up to four times
    return uniquePoints(ip, options);
}

/**
 * Removes duplicated intersection points, keeping the first occurrence and the order.
 * Points are equal up to library tolerance (Point.equalTo). Composite shapes are
 * intersected edge by edge, so a hit at a shared vertex is otherwise reported twice (#200).
 * Simple O(n^2) loop: results are small, and it is faster than bucketing for them.
 * @param points
 * @param options - comparison options, see {@link ToleranceOptions}
 * @returns new array of unique points
 */
export function uniquePoints(points: Point[], options?: ToleranceOptions): Point[] {
    const unique: Point[] = [];
    for (const pt of points) {
        if (!unique.some(kept => kept.equalTo(pt, options))) {
            unique.push(pt);
        }
    }
    return unique;
}

export function createLineFromRay(ray: Ray, options?: ToleranceOptions): Line {
    return new Line(ray.start, ray.norm, options);
}

export function intersectRay2Segment(ray: Ray, segment: Segment, options?: ToleranceOptions): Point[] {
    return intersectSegment2Line(segment, createLineFromRay(ray, options), options).filter(pt =>
        ray.contains(pt, options)
    );
}

export function intersectRay2Box(ray: Ray, box: BoxLike, options?: ToleranceOptions): Point[] {
    return intersectLine2Box(createLineFromRay(ray, options), box, options).filter(pt => ray.contains(pt, options));
}

export function intersectRay2Line(ray: Ray, line: Line, options?: ToleranceOptions): Point[] {
    return intersectLine2Line(createLineFromRay(ray, options), line, options).filter(pt => ray.contains(pt, options));
}

export function intersectRay2Ray(ray1: Ray, ray2: Ray, options?: ToleranceOptions): Point[] {
    return intersectLine2Line(createLineFromRay(ray1, options), createLineFromRay(ray2, options), options)
        .filter(pt => ray1.contains(pt, options))
        .filter(pt => ray2.contains(pt, options));
}
