'use strict';

// Intersection pair functions of the curves group (Circle, Arc), ADR 0001 group 2.
// The intersection module (intersection.js) re-exports them.

import {intersectLine2Box, createLineFromRay, uniquePoints, boxToSegments} from './intersection_linear';
import {Line} from '../classes/line';
import {Vector} from '../classes/vector';
import {Circle} from '../classes/circle';
import {EQ, EQ_0, GT, LT} from '../utils/utils';

export function intersectLine2Circle(line, circle) {
    let ip = [];
    let prj = circle.pc.projectionOn(line); // projection of circle center on a line
    let dist = circle.pc.distanceTo(prj)[0]; // distance from circle center to projection

    if (EQ(dist, circle.r)) {
        // line tangent to circle - return single intersection point
        ip.push(prj);
    } else if (LT(dist, circle.r)) {
        // return two intersection points
        let delta = Math.sqrt(circle.r * circle.r - dist * dist);
        let v_trans, pt;

        v_trans = line.norm.rotate90CCW().multiply(delta);
        pt = prj.translate(v_trans);
        ip.push(pt);

        v_trans = line.norm.rotate90CW().multiply(delta);
        pt = prj.translate(v_trans);
        ip.push(pt);
    }
    return ip;
}

export function intersectLine2Arc(line, arc) {
    let ip = [];

    if (intersectLine2Box(line, arc.box).length === 0) {
        return ip;
    }

    let circle = new Circle(arc.pc, arc.r);
    let ip_tmp = intersectLine2Circle(line, circle);
    for (let pt of ip_tmp) {
        if (pt.on(arc)) {
            ip.push(pt);
        }
    }

    return ip;
}

export function intersectSegment2Circle(segment, circle) {
    let ips = [];

    // Special case of zero length segment
    if (segment.isZeroLength()) {
        let [dist, _] = segment.ps.distanceTo(circle.pc);
        if (EQ(dist, circle.r)) {
            ips.push(segment.ps);
        }
        return ips;
    }

    // Non zero-length segment
    let line = new Line(segment.ps, segment.pe);

    let ips_tmp = intersectLine2Circle(line, circle);

    for (let ip of ips_tmp) {
        if (ip.on(segment)) {
            ips.push(ip);
        }
    }

    return ips;
}

export function intersectSegment2Arc(segment, arc) {
    let ip = [];

    // Special case of zero-length segment
    if (segment.isZeroLength()) {
        if (segment.ps.on(arc)) {
            ip.push(segment.ps);
        }
        return ip;
    }

    // Non-zero length segment
    let line = new Line(segment.ps, segment.pe);
    let circle = new Circle(arc.pc, arc.r);

    let ip_tmp = intersectLine2Circle(line, circle);

    for (let pt of ip_tmp) {
        if (pt.on(segment) && pt.on(arc)) {
            ip.push(pt);
        }
    }
    return ip;
}

export function intersectCircle2Circle(circle1, circle2) {
    let ip = [];

    let vec = new Vector(circle1.pc, circle2.pc);

    let r1 = circle1.r;
    let r2 = circle2.r;

    // Degenerated circle
    if (EQ_0(r1) || EQ_0(r2)) return ip;

    // In case of equal circles return one leftmost point
    if (EQ_0(vec.x) && EQ_0(vec.y) && EQ(r1, r2)) {
        ip.push(circle1.pc.translate(-r1, 0));
        return ip;
    }

    let dist = circle1.pc.distanceTo(circle2.pc)[0];

    if (GT(dist, r1 + r2))
        // circles too far, no intersections
        return ip;

    if (LT(dist, Math.abs(r1 - r2)))
        // one circle is contained within another, no intersections
        return ip;

    // Normalize vector.
    vec.x /= dist;
    vec.y /= dist;

    let pt;

    // Case of touching from outside or from inside - single intersection point
    // The point lies towards circle2's center, unless circle1 is the inner circle
    const touchingOutside = EQ(dist, r1 + r2);
    if (touchingOutside || EQ(dist, Math.abs(r1 - r2))) {
        const dir = touchingOutside || r1 > r2 ? 1 : -1;
        pt = circle1.pc.translate(dir * r1 * vec.x, dir * r1 * vec.y);
        ip.push(pt);
        return ip;
    }

    // Case of two intersection points

    // Distance from first center to center of common chord:
    //   a = (r1^2 - r2^2 + d^2) / 2d
    // Separate for better accuracy
    let a = (r1 * r1) / (2 * dist) - (r2 * r2) / (2 * dist) + dist / 2;

    let mid_pt = circle1.pc.translate(a * vec.x, a * vec.y);
    let h = Math.sqrt(r1 * r1 - a * a);
    // let norm;

    // norm = vec.rotate90CCW().multiply(h);
    pt = mid_pt.translate(vec.rotate90CCW().multiply(h));
    ip.push(pt);

    // norm = vec.rotate90CW();
    pt = mid_pt.translate(vec.rotate90CW().multiply(h));
    ip.push(pt);

    return ip;
}

export function intersectCircle2Box(circle, box) {
    let ips = [];
    for (let seg of boxToSegments(box)) {
        ips.push(...intersectSegment2Circle(seg, circle));
    }
    // Adjacent sides share a corner, so an intersection at a corner is found twice
    return uniquePoints(ips);
}

export function intersectArc2Arc(arc1, arc2) {
    let ip = [];

    // Special case: overlapping arcs
    // May return up to 4 intersection points
    if (arc1.pc.equalTo(arc2.pc) && EQ(arc1.r, arc2.r)) {
        let pt;

        pt = arc1.start;
        if (pt.on(arc2)) ip.push(pt);

        pt = arc1.end;
        if (pt.on(arc2)) ip.push(pt);

        pt = arc2.start;
        if (pt.on(arc1)) ip.push(pt);

        pt = arc2.end;
        if (pt.on(arc1)) ip.push(pt);

        // Endpoints of the two arcs may coincide (e.g. equal arcs, or arcs touching
        // at an end), and a full-circle arc has start equal to end
        return uniquePoints(ip);
    }

    // Common case
    let circle1 = new Circle(arc1.pc, arc1.r);
    let circle2 = new Circle(arc2.pc, arc2.r);
    let ip_tmp = circle1.intersect(circle2);
    for (let pt of ip_tmp) {
        if (pt.on(arc1) && pt.on(arc2)) {
            ip.push(pt);
        }
    }
    return ip;
}

export function intersectArc2Circle(arc, circle) {
    let ip = [];

    // Case when arc center incident to circle center
    // Return arc's end points as 2 intersection points
    if (circle.pc.equalTo(arc.pc) && EQ(circle.r, arc.r)) {
        ip.push(arc.start);
        ip.push(arc.end);
        // A full-circle arc has start equal to end
        return uniquePoints(ip);
    }

    // Common case
    let circle1 = circle;
    let circle2 = new Circle(arc.pc, arc.r);
    let ip_tmp = intersectCircle2Circle(circle1, circle2);
    for (let pt of ip_tmp) {
        if (pt.on(arc)) {
            ip.push(pt);
        }
    }
    return ip;
}

export function intersectArc2Box(arc, box) {
    let ips = [];
    for (let seg of boxToSegments(box)) {
        ips.push(...intersectSegment2Arc(seg, arc));
    }
    // Adjacent sides share a corner, so an intersection at a corner is found twice
    return uniquePoints(ips);
}

export function intersectRay2Arc(ray, arc) {
    return intersectLine2Arc(createLineFromRay(ray), arc).filter(pt => ray.contains(pt));
}

export function intersectRay2Circle(ray, circle) {
    return intersectLine2Circle(createLineFromRay(ray), circle).filter(pt => ray.contains(pt));
}
