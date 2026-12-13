/**
 * Shared types (ADR 0001, section 7). Type only: nothing here exists at runtime, so every module
 * may import from it with `import type`, whatever its group.
 */
import type {Arc} from './classes/arc';
import type {Circle} from './classes/circle';
import type {Edge, MultilineEdgeShape} from './classes/edge';
import type {Face} from './classes/face';
import type {Line} from './classes/line';
import type {Multiline} from './classes/multiline';
import type {Point} from './classes/point';
import type {Polygon} from './classes/polygon';
import type {Ray} from './classes/ray';
import type {Rect} from './classes/rect';
import type {Segment} from './classes/segment';
import type {Vector} from './classes/vector';

/** Any shape of the library, as in the 1.x typings */
export type AnyShape = Point | Vector | Line | Ray | Circle | Rect | Segment | Arc | Polygon | Multiline;

/**
 * Result of <code>distanceTo()</code>: a plain array, typed as a labeled tuple (ADR 0001, section 3a;
 * ADR 0002, section 2)
 */
export type DistanceResult = [dist: number, shortestSegment: Segment];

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
    distanceFrom(shape: AnyShape): DistanceResult;
}

/**
 * Call-back hook of a higher-ranked shape: a lower-ranked shape answers <code>intersect()</code>
 * by calling the higher-ranked shape's own <code>intersect()</code> (ADR 0001, section 3).
 * @internal
 */
export interface IntersectHook {
    intersect(shape: AnyShape): Point[];
}

/**
 * Smart intersection point of boolean operations and <code>Polygon.cut()</code>: an intersection
 * point that refers to the edges it lies on (src/data_structures/smart_intersections).
 * <code>S</code> is the shape type of the edges: <code>EdgeShape</code> for a polygon,
 * <code>MultilineEdgeShape</code> for a multiline. Not meant for application code, but published:
 * the SmartIntersections and BooleanOperations exports name it (an internal tag would make stripInternal
 * leave those declarations broken).
 */
export interface IntersectionPoint<S extends MultilineEdgeShape = MultilineEdgeShape> {
    /** Index of the point in its array; -1 marks a point to be filtered out */
    id: number;
    pt: Point;
    /** Arc length of the point from the start of its face or multiline */
    arc_length: number;
    /** Edge ending at the point (after the split); undefined once the chain before the point is removed */
    edge_before: Edge<S> | undefined;
    /** Edge starting at the point (after the split); undefined once the chain after the point is removed */
    edge_after: Edge<S> | undefined;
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
export interface Intersections<S1 extends MultilineEdgeShape = MultilineEdgeShape, S2 extends MultilineEdgeShape = S1> {
    int_points1: IntersectionPoint<S1>[];
    int_points2: IntersectionPoint<S2>[];
    int_points1_sorted: IntersectionPoint<S1>[];
    int_points2_sorted: IntersectionPoint<S2>[];
}
