/**
 * Intersection of shapes with polygons and multilines (ADR 0001, group 4), and the pair functions of the
 * lower groups, re-exported so that 1.x imports of this module keep working.
 */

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
import type {Arc} from '../classes/arc';
import type {Circle} from '../classes/circle';
import type {Edge, MultilineEdge} from '../classes/edge';
import type {Line} from '../classes/line';
import type {Multiline} from '../classes/multiline';
import type {Point} from '../classes/point';
import type {Polygon} from '../classes/polygon';
import type {Ray} from '../classes/ray';
import type {Segment} from '../classes/segment';
import type {AnyShape, IntersectHook} from '../types';

// The edge is a polygon edge: its shape is a segment or an arc
export function intersectEdge2Segment(edge: Edge, segment: Segment): Point[] {
    return edge.isSegment
        ? intersectSegment2Segment(edge.shape as Segment, segment)
        : intersectSegment2Arc(segment, edge.shape as Arc);
}

export function intersectEdge2Arc(edge: Edge, arc: Arc): Point[] {
    return edge.isSegment ? intersectSegment2Arc(edge.shape as Segment, arc) : intersectArc2Arc(edge.shape as Arc, arc);
}

export function intersectEdge2Line(edge: Edge, line: Line): Point[] {
    return edge.isSegment
        ? intersectSegment2Line(edge.shape as Segment, line)
        : intersectLine2Arc(line, edge.shape as Arc);
}

export function intersectEdge2Ray(edge: Edge, ray: Ray): Point[] {
    return edge.isSegment ? intersectRay2Segment(ray, edge.shape as Segment) : intersectRay2Arc(ray, edge.shape as Arc);
}

export function intersectEdge2Circle(edge: Edge, circle: Circle): Point[] {
    return edge.isSegment
        ? intersectSegment2Circle(edge.shape as Segment, circle)
        : intersectArc2Circle(edge.shape as Arc, circle);
}

export function intersectSegment2Polygon(segment: Segment, polygon: Polygon): Point[] {
    const ip: Point[] = [];

    for (const edge of polygon.edges) {
        ip.push(...intersectEdge2Segment(edge, segment));
    }

    // Adjacent edges share a vertex, so an intersection at a vertex is found twice
    return uniquePoints(ip);
}

export function intersectArc2Polygon(arc: Arc, polygon: Polygon): Point[] {
    const ip: Point[] = [];

    for (const edge of polygon.edges) {
        ip.push(...intersectEdge2Arc(edge, arc));
    }

    // Adjacent edges share a vertex, so an intersection at a vertex is found twice
    return uniquePoints(ip);
}

export function intersectLine2Polygon(line: Line, polygon: Polygon): Point[] {
    const ip: Point[] = [];

    if (polygon.isEmpty()) {
        return ip;
    }

    for (const edge of polygon.edges) {
        ip.push(...intersectEdge2Line(edge, line));
    }

    return line.sortPoints(uniquePoints(ip));
}

export function intersectCircle2Polygon(circle: Circle, polygon: Polygon): Point[] {
    const ip: Point[] = [];

    if (polygon.isEmpty()) {
        return ip;
    }

    for (const edge of polygon.edges) {
        ip.push(...intersectEdge2Circle(edge, circle));
    }

    // Adjacent edges share a vertex, so an intersection at a vertex is found twice
    return uniquePoints(ip);
}

// edge1 is an edge of a polygon or a multiline, edge2 is a polygon edge
export function intersectEdge2Edge(edge1: MultilineEdge, edge2: Edge): Point[] {
    if (edge1.isSegment) {
        return intersectEdge2Segment(edge2, edge1.shape as Segment);
    } else if (edge1.isArc) {
        return intersectEdge2Arc(edge2, edge1.shape as Arc);
    } else if (edge1.isLine) {
        return intersectEdge2Line(edge2, edge1.shape as Line);
    } else if (edge1.isRay) {
        return intersectEdge2Ray(edge2, edge1.shape as Ray);
    }
    return [];
}

export function intersectEdge2Polygon(edge: MultilineEdge, polygon: Polygon): Point[] {
    const ip: Point[] = [];

    // Box tests are exact: extend the edge box by the tolerance so that edges which
    // touch within DP_TOL are still tested for intersection (issue #207)
    const box = edge.shape.box.extend(getTolerance());

    if (polygon.isEmpty() || box.not_intersect(polygon.box)) {
        return ip;
    }

    const resp_edges = polygon.edges.search(box);

    for (const resp_edge of resp_edges) {
        ip.push(...intersectEdge2Edge(edge, resp_edge));
    }

    // Adjacent polygon edges share a vertex, so an intersection at a vertex is found twice
    return uniquePoints(ip);
}

export function intersectMultiline2Polygon(multiline: Multiline, polygon: Polygon): Point[] {
    const ip: Point[] = [];

    if (polygon.isEmpty() || multiline.size === 0) {
        return ip;
    }

    for (const edge of multiline) {
        // Accumulate with push: re-spreading the whole array for every edge was O(n^2)
        for (const pt of intersectEdge2Polygon(edge, polygon)) ip.push(pt);
    }

    // Adjacent multiline edges share a vertex, so a vertex on the polygon boundary is found twice
    return uniquePoints(ip);
}

export function intersectPolygon2Polygon(polygon1: Polygon, polygon2: Polygon): Point[] {
    const ip: Point[] = [];

    if (polygon1.isEmpty() || polygon2.isEmpty()) {
        return ip;
    }

    // Polygons touching within DP_TOL may have exactly disjoint boxes (issue #207)
    if (polygon1.box.extend(getTolerance()).not_intersect(polygon2.box)) {
        return ip;
    }

    for (const edge1 of polygon1.edges) {
        // Accumulate with push: re-spreading the whole array for every edge was O(n^2)
        for (const pt of intersectEdge2Polygon(edge1, polygon2)) ip.push(pt);
    }

    // Adjacent edges of polygon1 share a vertex, so a vertex on polygon2 boundary is found twice
    return uniquePoints(ip);
}

export function intersectShape2Polygon(shape: AnyShape, polygon: Polygon): Point[] {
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

export function intersectRay2Polygon(ray: Ray, polygon: Polygon): Point[] {
    return intersectLine2Polygon(createLineFromRay(ray), polygon).filter(pt => ray.contains(pt));
}

export function intersectShape2Shape(shape1: AnyShape, shape2: AnyShape): Point[] {
    // Every shape of the library has intersect(); anything else is rejected
    if (
        (shape1 as Partial<IntersectHook>).intersect &&
        (shape1 as Partial<IntersectHook>).intersect instanceof Function
    ) {
        return (shape1 as IntersectHook).intersect(shape2);
    }
    throw Errors.UNSUPPORTED_SHAPE_TYPE;
}

export function intersectShape2Multiline(shape: AnyShape, multiline: Multiline): Point[] {
    const ip: Point[] = [];
    for (const edge of multiline) {
        for (const pt of intersectShape2Shape(shape, edge.shape)) ip.push(pt);
    }
    // Adjacent multiline edges share a vertex, so an intersection at a vertex is found twice (issue #200)
    return uniquePoints(ip);
}

export function intersectMultiline2Multiline(multiline1: Multiline, multiline2: Multiline): Point[] {
    const ip: Point[] = [];
    for (const edge1 of multiline1) {
        for (const edge2 of multiline2) {
            ip.push(...intersectShape2Shape(edge1.shape, edge2.shape));
        }
    }
    // Adjacent edges of either multiline share a vertex, so an intersection at a vertex is found
    // up to four times (issue #200)
    return uniquePoints(ip);
}
