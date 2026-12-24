// Intersection pair functions of the curves group (Circle, Arc), ADR 0001 group 2.
// The intersection module (intersection.ts) re-exports them.

import {intersectLine2Box, createLineFromRay, uniquePoints, boxToSegments} from './intersection_linear';
import {Line} from '../shapes/line';
import {Vector} from '../math/vector';
import {Circle} from '../shapes/circle';
import {EQ, EQ_0, GT, LT} from '../utils/utils';
import type {BoxLike} from './intersection_linear';
import type {Arc} from '../shapes/arc';
import type {Point} from '../shapes/point';
import type {Ray} from '../shapes/ray';
import type {Segment} from '../shapes/segment';
import type {ToleranceOptions} from '../types';

export function intersectLine2Circle(line: Line, circle: Circle, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];
    const prj = circle.pc.projectionOn(line, options); // projection of circle center on a line
    const dist = circle.pc.distanceTo(prj, options)[0]; // distance from circle center to projection

    if (EQ(dist, circle.r, options)) {
        // line tangent to circle - return single intersection point
        ip.push(prj);
    } else if (LT(dist, circle.r, options)) {
        // return two intersection points
        const delta = Math.sqrt(circle.r * circle.r - dist * dist);
        let v_trans: Vector, pt: Point;

        v_trans = line.norm.rotate90CCW().multiply(delta);
        pt = prj.translate(v_trans);
        ip.push(pt);

        v_trans = line.norm.rotate90CW().multiply(delta);
        pt = prj.translate(v_trans);
        ip.push(pt);
    }
    return ip;
}

export function intersectLine2Arc(line: Line, arc: Arc, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];

    if (intersectLine2Box(line, arc.box, options).length === 0) {
        return ip;
    }

    const circle = new Circle(arc.pc, arc.r);
    const ip_tmp = intersectLine2Circle(line, circle, options);
    for (const pt of ip_tmp) {
        if (pt.on(arc, options)) {
            ip.push(pt);
        }
    }

    return ip;
}

export function intersectSegment2Circle(segment: Segment, circle: Circle, options?: ToleranceOptions): Point[] {
    const ips: Point[] = [];

    // Special case of zero length segment
    if (segment.isZeroLength(options)) {
        const [dist] = segment.ps.distanceTo(circle.pc, options);
        if (EQ(dist, circle.r, options)) {
            ips.push(segment.ps);
        }
        return ips;
    }

    // Non zero-length segment
    const line = new Line(segment.ps, segment.pe, options);

    const ips_tmp = intersectLine2Circle(line, circle, options);

    for (const ip of ips_tmp) {
        if (ip.on(segment, options)) {
            ips.push(ip);
        }
    }

    return ips;
}

export function intersectSegment2Arc(segment: Segment, arc: Arc, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];

    // Special case of zero-length segment
    if (segment.isZeroLength(options)) {
        if (segment.ps.on(arc, options)) {
            ip.push(segment.ps);
        }
        return ip;
    }

    // Non-zero length segment
    const line = new Line(segment.ps, segment.pe, options);
    const circle = new Circle(arc.pc, arc.r);

    const ip_tmp = intersectLine2Circle(line, circle, options);

    for (const pt of ip_tmp) {
        if (pt.on(segment, options) && pt.on(arc, options)) {
            ip.push(pt);
        }
    }
    return ip;
}

export function intersectCircle2Circle(circle1: Circle, circle2: Circle, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];

    const vec = new Vector(circle1.pc, circle2.pc);

    const r1 = circle1.r;
    const r2 = circle2.r;

    // Degenerated circle
    if (EQ_0(r1, options) || EQ_0(r2, options)) return ip;

    // In case of equal circles return one leftmost point
    if (EQ_0(vec.x, options) && EQ_0(vec.y, options) && EQ(r1, r2, options)) {
        ip.push(circle1.pc.translate(-r1, 0));
        return ip;
    }

    const dist = circle1.pc.distanceTo(circle2.pc, options)[0];

    if (GT(dist, r1 + r2, options))
        // circles too far, no intersections
        return ip;

    if (LT(dist, Math.abs(r1 - r2), options))
        // one circle is contained within another, no intersections
        return ip;

    // Normalize vector.
    vec.x /= dist;
    vec.y /= dist;

    let pt: Point;

    // Case of touching from outside or from inside - single intersection point
    // The point lies towards circle2's center, unless circle1 is the inner circle
    const touchingOutside = EQ(dist, r1 + r2, options);
    if (touchingOutside || EQ(dist, Math.abs(r1 - r2), options)) {
        const dir = touchingOutside || r1 > r2 ? 1 : -1;
        pt = circle1.pc.translate(dir * r1 * vec.x, dir * r1 * vec.y);
        ip.push(pt);
        return ip;
    }

    // Case of two intersection points

    // Distance from first center to center of common chord:
    //   a = (r1^2 - r2^2 + d^2) / 2d
    // Separate for better accuracy
    const a = (r1 * r1) / (2 * dist) - (r2 * r2) / (2 * dist) + dist / 2;

    const mid_pt = circle1.pc.translate(a * vec.x, a * vec.y);
    const h = Math.sqrt(r1 * r1 - a * a);
    // let norm;

    // norm = vec.rotate90CCW().multiply(h);
    pt = mid_pt.translate(vec.rotate90CCW().multiply(h));
    ip.push(pt);

    // norm = vec.rotate90CW();
    pt = mid_pt.translate(vec.rotate90CW().multiply(h));
    ip.push(pt);

    return ip;
}

export function intersectCircle2Box(circle: Circle, box: BoxLike, options?: ToleranceOptions): Point[] {
    const ips: Point[] = [];
    for (const seg of boxToSegments(box)) {
        ips.push(...intersectSegment2Circle(seg, circle, options));
    }
    // Adjacent sides share a corner, so an intersection at a corner is found twice
    return uniquePoints(ips, options);
}

export function intersectArc2Arc(arc1: Arc, arc2: Arc, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];

    // Special case: overlapping arcs
    // May return up to 4 intersection points
    if (arc1.pc.equalTo(arc2.pc, options) && EQ(arc1.r, arc2.r, options)) {
        let pt: Point;

        pt = arc1.start;
        if (pt.on(arc2, options)) ip.push(pt);

        pt = arc1.end;
        if (pt.on(arc2, options)) ip.push(pt);

        pt = arc2.start;
        if (pt.on(arc1, options)) ip.push(pt);

        pt = arc2.end;
        if (pt.on(arc1, options)) ip.push(pt);

        // Endpoints of the two arcs may coincide (e.g. equal arcs, or arcs touching
        // at an end), and a full-circle arc has start equal to end
        return uniquePoints(ip, options);
    }

    // Common case
    const circle1 = new Circle(arc1.pc, arc1.r);
    const circle2 = new Circle(arc2.pc, arc2.r);
    const ip_tmp = circle1.intersect(circle2, options);
    for (const pt of ip_tmp) {
        if (pt.on(arc1, options) && pt.on(arc2, options)) {
            ip.push(pt);
        }
    }
    return ip;
}

export function intersectArc2Circle(arc: Arc, circle: Circle, options?: ToleranceOptions): Point[] {
    const ip: Point[] = [];

    // Case when arc center incident to circle center
    // Return arc's end points as 2 intersection points
    if (circle.pc.equalTo(arc.pc, options) && EQ(circle.r, arc.r, options)) {
        ip.push(arc.start);
        ip.push(arc.end);
        // A full-circle arc has start equal to end
        return uniquePoints(ip, options);
    }

    // Common case
    const circle1 = circle;
    const circle2 = new Circle(arc.pc, arc.r);
    const ip_tmp = intersectCircle2Circle(circle1, circle2, options);
    for (const pt of ip_tmp) {
        if (pt.on(arc, options)) {
            ip.push(pt);
        }
    }
    return ip;
}

export function intersectArc2Box(arc: Arc, box: BoxLike, options?: ToleranceOptions): Point[] {
    const ips: Point[] = [];
    for (const seg of boxToSegments(box)) {
        ips.push(...intersectSegment2Arc(seg, arc, options));
    }
    // Adjacent sides share a corner, so an intersection at a corner is found twice
    return uniquePoints(ips, options);
}

export function intersectRay2Arc(ray: Ray, arc: Arc, options?: ToleranceOptions): Point[] {
    return intersectLine2Arc(createLineFromRay(ray, options), arc, options).filter(pt => ray.contains(pt, options));
}

export function intersectRay2Circle(ray: Ray, circle: Circle, options?: ToleranceOptions): Point[] {
    return intersectLine2Circle(createLineFromRay(ray, options), circle, options).filter(pt =>
        ray.contains(pt, options)
    );
}
