/**
 * Shared types (ADR 0001, section 7). Type only: nothing here exists at runtime, so every module
 * may import from it with `import type`, whatever its group.
 */
import type {Arc} from './shapes/arc';
import type {Circle} from './shapes/circle';
import type {MultilineEdge} from './shapes/edge';
import type {Face} from './shapes/face';
import type {Line} from './shapes/line';
import type {Multiline} from './shapes/multiline';
import type {Point} from './shapes/point';
import type {Polygon} from './shapes/polygon';
import type {Ray} from './shapes/ray';
import type {Rect} from './shapes/rect';
import type {Segment} from './shapes/segment';

/** Any shape of the library. Unlike the 1.x typings it has no Vector: a Vector is not a shape (P3.16) */
export type AnyShape = Point | Line | Ray | Circle | Rect | Segment | Arc | Polygon | Multiline;

/**
 * Result of <code>distanceTo()</code>: a plain array, typed as a labeled tuple (ADR 0001, section 3a;
 * ADR 0002, section 2)
 */
export type DistanceResult = [dist: number, shortestSegment: Segment];

/**
 * Last argument of the methods and functions that compare numbers. Without it they compare with the
 * library tolerance, see <code>Utils.setTolerance()</code>.
 */
export interface ToleranceOptions {
    /**
     * Tolerance of this call only, a positive number. Every comparison made by the call uses it, as if
     * it were set with <code>Utils.setTolerance()</code> for the duration of the call.
     */
    tolerance?: number;
}

/** Anything with numeric x and y: a Point, a Vector, or a plain object */
export interface PointLike {
    x: number;
    y: number;
}

/**
 * Call-back hook of a higher-ranked shape (Circle, Arc, Rect, Polygon, Multiline): a lower-ranked
 * shape answers <code>distanceTo()</code> by calling it (ADR 0001, section 3). Internal, not public API.
 * @internal
 */
export interface DistanceFromHook {
    distanceFrom(shape: AnyShape, options?: ToleranceOptions): DistanceResult;
}

/**
 * Call-back hook of a higher-ranked shape: a lower-ranked shape answers <code>intersect()</code>
 * by calling the higher-ranked shape's own <code>intersect()</code> (ADR 0001, section 3).
 * @internal
 */
export interface IntersectHook {
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[];
}

/**
 * Smart intersection point of boolean operations and <code>Polygon.cut()</code>: an intersection
 * point that refers to the edges it lies on (src/data_structures/smart_intersections).
 * <code>E</code> is the edge type: <code>PolygonEdge</code> for a polygon, <code>MultilineEdge</code> for a
 * multiline. Not meant for application code, but published: the SmartIntersections and
 * BooleanOperations exports name it (an internal tag would make stripInternal leave those
 * declarations broken).
 */
export interface IntersectionPoint<E extends MultilineEdge = MultilineEdge> {
    /** Index of the point in its array; -1 marks a point to be filtered out */
    id: number;
    pt: Point;
    /** Arc length of the point from the start of its face or multiline */
    arc_length: number;
    /** Edge ending at the point (after the split); undefined once the chain before the point is removed */
    edge_before: E | undefined;
    /** Edge starting at the point (after the split); undefined once the chain after the point is removed */
    edge_after: E | undefined;
    face: Face | undefined;
    /** NOT_VERTEX, or START_VERTEX and END_VERTEX bits */
    is_vertex: number;
    /** Index of the face, set when the points are sorted */
    faceId?: number;
}

/**
 * Intersection points of two polygons (or of a multiline and a polygon), in the order they were
 * found and sorted by face and arc length. Published for the same reason as {@link IntersectionPoint}.
 */
export interface Intersections<E1 extends MultilineEdge = MultilineEdge, E2 extends MultilineEdge = E1> {
    int_points1: IntersectionPoint<E1>[];
    int_points2: IntersectionPoint<E2>[];
    int_points1_sorted: IntersectionPoint<E1>[];
    int_points2_sorted: IntersectionPoint<E2>[];
}
