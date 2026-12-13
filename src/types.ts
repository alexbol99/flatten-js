/**
 * Shared types (ADR 0001, section 7). Type only: nothing here exists at runtime, so every module
 * may import from it with `import type`, whatever its group.
 */
import type {Arc} from './classes/arc';
import type {Circle} from './classes/circle';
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
