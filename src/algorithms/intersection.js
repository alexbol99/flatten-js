/**
 * Intersection
 *
 * */

'use strict';

import Flatten from '../flatten';
import {
    intersectLine2Line,
    intersectSegment2Line,
    intersectSegment2Segment,
    snapToSegmentEndpoints,
    isPointInSegmentBox,
    intersectLine2Box,
    intersectSegment2Box,
    intersectBox2Box,
    createLineFromRay,
    intersectRay2Segment,
    intersectRay2Line,
    intersectRay2Ray,
    intersectRay2Box,
    uniquePoints
} from './intersection_linear';
export {
    intersectLine2Line,
    intersectSegment2Line,
    intersectSegment2Segment,
    snapToSegmentEndpoints,
    isPointInSegmentBox,
    intersectLine2Box,
    intersectSegment2Box,
    intersectBox2Box,
    createLineFromRay,
    intersectRay2Segment,
    intersectRay2Line,
    intersectRay2Ray,
    intersectRay2Box,
    uniquePoints
} from './intersection_linear';
import {Errors} from '../utils/errors';
import {EQ, EQ_0, GE, GT, LE, LT} from '../utils/utils';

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

    let circle = new Flatten.Circle(arc.pc, arc.r);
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
    let line = new Flatten.Line(segment.ps, segment.pe);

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
    let line = new Flatten.Line(segment.ps, segment.pe);
    let circle = new Flatten.Circle(arc.pc, arc.r);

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

    let vec = new Flatten.Vector(circle1.pc, circle2.pc);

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
    for (let seg of box.toSegments()) {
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
    let circle1 = new Flatten.Circle(arc1.pc, arc1.r);
    let circle2 = new Flatten.Circle(arc2.pc, arc2.r);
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
    let circle2 = new Flatten.Circle(arc.pc, arc.r);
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
    for (let seg of box.toSegments()) {
        ips.push(...intersectSegment2Arc(seg, arc));
    }
    // Adjacent sides share a corner, so an intersection at a corner is found twice
    return uniquePoints(ips);
}

export function intersectEdge2Segment(edge, segment) {
    return edge.isSegment ? intersectSegment2Segment(edge.shape, segment) : intersectSegment2Arc(segment, edge.shape);
}

export function intersectEdge2Arc(edge, arc) {
    return edge.isSegment ? intersectSegment2Arc(edge.shape, arc) : intersectArc2Arc(edge.shape, arc);
}

export function intersectEdge2Line(edge, line) {
    return edge.isSegment ? intersectSegment2Line(edge.shape, line) : intersectLine2Arc(line, edge.shape);
}

export function intersectEdge2Ray(edge, ray) {
    return edge.isSegment ? intersectRay2Segment(ray, edge.shape) : intersectRay2Arc(ray, edge.shape);
}

export function intersectEdge2Circle(edge, circle) {
    return edge.isSegment ? intersectSegment2Circle(edge.shape, circle) : intersectArc2Circle(edge.shape, circle);
}

export function intersectSegment2Polygon(segment, polygon) {
    let ip = [];

    for (let edge of polygon.edges) {
        ip.push(...intersectEdge2Segment(edge, segment));
    }

    // Adjacent edges share a vertex, so an intersection at a vertex is found twice
    return uniquePoints(ip);
}

export function intersectArc2Polygon(arc, polygon) {
    let ip = [];

    for (let edge of polygon.edges) {
        ip.push(...intersectEdge2Arc(edge, arc));
    }

    // Adjacent edges share a vertex, so an intersection at a vertex is found twice
    return uniquePoints(ip);
}

export function intersectLine2Polygon(line, polygon) {
    let ip = [];

    if (polygon.isEmpty()) {
        return ip;
    }

    for (let edge of polygon.edges) {
        ip.push(...intersectEdge2Line(edge, line));
    }

    return line.sortPoints(uniquePoints(ip));
}

export function intersectCircle2Polygon(circle, polygon) {
    let ip = [];

    if (polygon.isEmpty()) {
        return ip;
    }

    for (let edge of polygon.edges) {
        ip.push(...intersectEdge2Circle(edge, circle));
    }

    // Adjacent edges share a vertex, so an intersection at a vertex is found twice
    return uniquePoints(ip);
}

export function intersectEdge2Edge(edge1, edge2) {
    if (edge1.isSegment) {
        return intersectEdge2Segment(edge2, edge1.shape);
    } else if (edge1.isArc) {
        return intersectEdge2Arc(edge2, edge1.shape);
    } else if (edge1.isLine) {
        return intersectEdge2Line(edge2, edge1.shape);
    } else if (edge1.isRay) {
        return intersectEdge2Ray(edge2, edge1.shape);
    }
    return [];
}

export function intersectEdge2Polygon(edge, polygon) {
    let ip = [];

    // Box tests are exact: extend the edge box by the tolerance so that edges which
    // touch within DP_TOL are still tested for intersection (issue #207)
    const box = edge.shape.box.extend(Flatten.DP_TOL);

    if (polygon.isEmpty() || box.not_intersect(polygon.box)) {
        return ip;
    }

    let resp_edges = polygon.edges.search(box);

    for (let resp_edge of resp_edges) {
        ip.push(...intersectEdge2Edge(edge, resp_edge));
    }

    // Adjacent polygon edges share a vertex, so an intersection at a vertex is found twice
    return uniquePoints(ip);
}

export function intersectMultiline2Polygon(multiline, polygon) {
    let ip = [];

    if (polygon.isEmpty() || multiline.size === 0) {
        return ip;
    }

    for (let edge of multiline) {
        // Accumulate with push: re-spreading the whole array for every edge was O(n^2)
        for (let pt of intersectEdge2Polygon(edge, polygon)) ip.push(pt);
    }

    // Adjacent multiline edges share a vertex, so a vertex on the polygon boundary is found twice
    return uniquePoints(ip);
}

export function intersectPolygon2Polygon(polygon1, polygon2) {
    let ip = [];

    if (polygon1.isEmpty() || polygon2.isEmpty()) {
        return ip;
    }

    // Polygons touching within DP_TOL may have exactly disjoint boxes (issue #207)
    if (polygon1.box.extend(Flatten.DP_TOL).not_intersect(polygon2.box)) {
        return ip;
    }

    for (let edge1 of polygon1.edges) {
        // Accumulate with push: re-spreading the whole array for every edge was O(n^2)
        for (let pt of intersectEdge2Polygon(edge1, polygon2)) ip.push(pt);
    }

    // Adjacent edges of polygon1 share a vertex, so a vertex on polygon2 boundary is found twice
    return uniquePoints(ip);
}

export function intersectShape2Polygon(shape, polygon) {
    if (shape instanceof Flatten.Line) {
        return intersectLine2Polygon(shape, polygon);
    } else if (shape instanceof Flatten.Segment) {
        return intersectSegment2Polygon(shape, polygon);
    } else if (shape instanceof Flatten.Arc) {
        return intersectArc2Polygon(shape, polygon);
    } else {
        return [];
    }
}

export function intersectRay2Arc(ray, arc) {
    return intersectLine2Arc(createLineFromRay(ray), arc).filter(pt => ray.contains(pt));
}

export function intersectRay2Circle(ray, circle) {
    return intersectLine2Circle(createLineFromRay(ray), circle).filter(pt => ray.contains(pt));
}

export function intersectRay2Polygon(ray, polygon) {
    return intersectLine2Polygon(createLineFromRay(ray), polygon).filter(pt => ray.contains(pt));
}

export function intersectShape2Shape(shape1, shape2) {
    if (shape1.intersect && shape1.intersect instanceof Function) {
        return shape1.intersect(shape2);
    }
    throw Errors.UNSUPPORTED_SHAPE_TYPE;
}

export function intersectShape2Multiline(shape, multiline) {
    let ip = [];
    for (let edge of multiline) {
        for (let pt of intersectShape2Shape(shape, edge.shape)) ip.push(pt);
    }
    // Adjacent multiline edges share a vertex, so an intersection at a vertex is found twice (issue #200)
    return uniquePoints(ip);
}

export function intersectMultiline2Multiline(multiline1, multiline2) {
    let ip = [];
    for (let edge1 of multiline1) {
        for (let edge2 of multiline2) {
            ip.push(...intersectShape2Shape(edge1.shape, edge2.shape));
        }
    }
    // Adjacent edges of either multiline share a vertex, so an intersection at a vertex is found
    // up to four times (issue #200)
    return uniquePoints(ip);
}
