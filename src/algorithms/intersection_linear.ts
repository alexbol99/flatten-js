'use strict';

import {Line} from '../classes/line';
import {Point} from '../classes/point';
import {Segment} from '../classes/segment';
import {Vector} from '../classes/vector';
import {EQ_0, GE, LE} from '../utils/utils';

export function intersectLine2Line(line1, line2) {
    let ip = [];

    let [A1, B1, C1] = line1.standard;
    let [A2, B2, C2] = line2.standard;

    /* Cramer's rule */
    let det = A1 * B2 - B1 * A2;
    let detX = C1 * B2 - B1 * C2;
    let detY = A1 * C2 - C1 * A2;

    if (!EQ_0(det)) {
        let x, y;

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
 * @param {{xmin: number, ymin: number, xmax: number, ymax: number}} box
 * @returns {Segment[]}
 */
export function boxToSegments(box) {
    const p0 = new Point(box.xmin, box.ymin);
    const p1 = new Point(box.xmax, box.ymin);
    const p2 = new Point(box.xmax, box.ymax);
    const p3 = new Point(box.xmin, box.ymax);
    return [new Segment(p0, p1), new Segment(p1, p2), new Segment(p2, p3), new Segment(p3, p0)];
}

export function intersectLine2Box(line, box) {
    let ips = [];
    for (let seg of boxToSegments(box)) {
        ips.push(...intersectSegment2Line(seg, line));
    }
    // A line through a box corner hits two adjacent sides at the same point
    return uniquePoints(ips);
}

export function intersectSegment2Line(seg, line) {
    let ip = [];

    // Boundary cases
    if (seg.ps.on(line)) {
        ip.push(seg.ps);
    }
    // If both ends lay on line, return two intersection points
    if (seg.pe.on(line) && !seg.isZeroLength()) {
        ip.push(seg.pe);
    }

    if (ip.length > 0) {
        return ip; // done, intersection found
    }

    // If zero-length segment and nothing found, return no intersections
    if (seg.isZeroLength()) {
        return ip;
    }

    // Not a boundary case, check if both points are on the same side and
    // hence there is no intersection
    if ((seg.ps.leftTo(line) && seg.pe.leftTo(line)) || (!seg.ps.leftTo(line) && !seg.pe.leftTo(line))) {
        return ip;
    }

    // Calculate intersection between lines
    let line1 = new Line(seg.ps, seg.pe);
    return intersectLine2Line(line1, line);
}

export function intersectSegment2Segment(seg1, seg2) {
    let ip = [];

    // Special case of seg1 zero length
    if (seg1.isZeroLength()) {
        if (seg1.ps.on(seg2)) {
            ip.push(seg1.ps);
        }
        return ip;
    }

    // Special case of seg2 zero length
    if (seg2.isZeroLength()) {
        if (seg2.ps.on(seg1)) {
            ip.push(seg2.ps);
        }
        return ip;
    }

    // Neither seg1 nor seg2 is zero length
    let line1 = new Line(seg1.ps, seg1.pe);
    let line2 = new Line(seg2.ps, seg2.pe);

    // Check overlapping between segments in case of incidence.
    // If segments touching, add one point. If overlapping, add two points
    if (line1.incidentTo(line2)) {
        if (seg1.ps.on(seg2)) {
            ip.push(seg1.ps);
        }
        if (seg1.pe.on(seg2)) {
            ip.push(seg1.pe);
        }
        if (seg2.ps.on(seg1) && !seg2.ps.equalTo(seg1.ps) && !seg2.ps.equalTo(seg1.pe)) {
            ip.push(seg2.ps);
        }
        if (seg2.pe.on(seg1) && !seg2.pe.equalTo(seg1.ps) && !seg2.pe.equalTo(seg1.pe)) {
            ip.push(seg2.pe);
        }
    } else if (line1.parallelTo(line2)) {
        const r = new Vector(seg1.ps, seg1.pe);
        const s = new Vector(seg2.ps, seg2.pe);
        const q_p = new Vector(seg1.ps, seg2.ps);
        const r_cross_s = r.cross(s);

        if (!EQ_0(r_cross_s)) {
            const t = q_p.cross(s) / r_cross_s;
            const u = q_p.cross(r) / r_cross_s;

            if (GE(t, 0) && LE(t, 1) && GE(u, 0) && LE(u, 1)) {
                ip.push(snapToSegmentEndpoints(seg1.ps.translate(r.multiply(t)), seg1, seg2));
            }
        }
    } else {
        /* not incident and not parallel - potential intersection */
        // Calculate intersection between lines
        let new_ip = intersectLine2Line(line1, line2);
        if (new_ip.length > 0) {
            if (isPointInSegmentBox(new_ip[0], seg1) && isPointInSegmentBox(new_ip[0], seg2)) {
                ip.push(snapToSegmentEndpoints(new_ip[0], seg1, seg2));
            }
        }
    }
    return ip;
}

export function snapToSegmentEndpoints(pt, seg1, seg2) {
    for (const endpoint of [seg1.ps, seg1.pe, seg2.ps, seg2.pe]) {
        if (pt.equalTo(endpoint)) {
            return endpoint;
        }
    }
    return pt;
}

export function isPointInSegmentBox(point, segment) {
    const box = segment.box;
    return LE(point.x, box.xmax) && GE(point.x, box.xmin) && LE(point.y, box.ymax) && GE(point.y, box.ymin);
}

export function intersectSegment2Box(segment, box) {
    let ips = [];
    for (let seg of boxToSegments(box)) {
        ips.push(...intersectSegment2Segment(seg, segment));
    }
    // Adjacent sides share a corner, so an intersection at a corner is found twice
    return uniquePoints(ips);
}

export function intersectBox2Box(box1, box2) {
    let ip = [];
    const sides2 = boxToSegments(box2);
    for (let segment1 of boxToSegments(box1)) {
        for (let segment2 of sides2) {
            ip.push(...intersectSegment2Segment(segment1, segment2));
        }
    }
    // Box sides share corners, so touching corners are found up to four times
    return uniquePoints(ip);
}

/**
 * Removes duplicated intersection points, keeping the first occurrence and the order.
 * Points are equal up to library tolerance (Point.equalTo). Composite shapes are
 * intersected edge by edge, so a hit at a shared vertex is otherwise reported twice (#200).
 * Simple O(n^2) loop: results are small, and it is faster than bucketing for them.
 * @param {Point[]} points
 * @returns {Point[]} new array of unique points
 */
export function uniquePoints(points) {
    const unique = [];
    for (let pt of points) {
        if (!unique.some(kept => kept.equalTo(pt))) {
            unique.push(pt);
        }
    }
    return unique;
}

export function createLineFromRay(ray) {
    return new Line(ray.start, ray.norm);
}

export function intersectRay2Segment(ray, segment) {
    return intersectSegment2Line(segment, createLineFromRay(ray)).filter(pt => ray.contains(pt));
}

export function intersectRay2Box(ray, box) {
    return intersectLine2Box(createLineFromRay(ray), box).filter(pt => ray.contains(pt));
}

export function intersectRay2Line(ray, line) {
    return intersectLine2Line(createLineFromRay(ray), line).filter(pt => ray.contains(pt));
}

export function intersectRay2Ray(ray1, ray2) {
    return intersectLine2Line(createLineFromRay(ray1), createLineFromRay(ray2))
        .filter(pt => ray1.contains(pt))
        .filter(pt => ray2.contains(pt));
}
