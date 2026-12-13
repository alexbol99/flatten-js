/**
 * Intersection
 *
 * */

'use strict';

import {isArc, isLine, isSegment} from '../utils/kind';
import {getTolerance} from '../utils/utils';
import {
    intersectSegment2Line,
    intersectSegment2Segment,
    createLineFromRay,
    intersectRay2Segment,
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
import {
    intersectLine2Arc,
    intersectSegment2Circle,
    intersectSegment2Arc,
    intersectArc2Arc,
    intersectArc2Circle,
    intersectRay2Arc
} from './intersection_curves';
export {
    intersectLine2Circle,
    intersectLine2Arc,
    intersectSegment2Circle,
    intersectSegment2Arc,
    intersectCircle2Circle,
    intersectCircle2Box,
    intersectArc2Arc,
    intersectArc2Circle,
    intersectArc2Box,
    intersectRay2Arc,
    intersectRay2Circle
} from './intersection_curves';
import {Errors} from '../utils/errors';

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
    const box = edge.shape.box.extend(getTolerance());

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
    if (polygon1.box.extend(getTolerance()).not_intersect(polygon2.box)) {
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
    if (isLine(shape)) {
        return intersectLine2Polygon(shape, polygon);
    } else if (isSegment(shape)) {
        return intersectSegment2Polygon(shape, polygon);
    } else if (isArc(shape)) {
        return intersectArc2Polygon(shape, polygon);
    } else {
        return [];
    }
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
