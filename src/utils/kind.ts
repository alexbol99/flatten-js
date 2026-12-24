/**
 * Type identity without instanceof (ADR 0001, section 4).
 *
 * Every class carries a brand under a shared symbol. Symbol.for returns the same symbol in
 * every copy of the library, so shapes built by a second copy (for example ESM and CJS
 * builds loaded together) are still recognized. Subclasses inherit the brand.
 *
 * Each check is its own function: checks built from one shared factory would share one
 * property-lookup site in V8, which turns megamorphic and slows every check down.
 *
 * The classes are imported as types only: this module stays a group 0 leaf at runtime.
 */

import type {Point} from '../shapes/point';
import type {Vector} from '../math/vector';
import type {Segment} from '../shapes/segment';
import type {Line} from '../shapes/line';
import type {Ray} from '../shapes/ray';
import type {Circle} from '../shapes/circle';
import type {Arc} from '../shapes/arc';
import type {Box} from '../math/box';
import type {Rect} from '../shapes/rect';
import type {Edge, MultilineEdgeShape} from '../shapes/edge';
import type {Face} from '../shapes/face';
import type {Multiline} from '../shapes/multiline';
import type {Polygon} from '../shapes/polygon';
import type {PlanarSet, PlanarSetShape} from '../data_structures/planar_set';
import type {Matrix} from '../math/matrix';

export const KIND: unique symbol = Symbol.for('@flatten-js/core/kind');

/** Brand of a library object, as read by {@link kindOf} */
export type Kind =
    | 'point'
    | 'vector'
    | 'segment'
    | 'line'
    | 'ray'
    | 'circle'
    | 'arc'
    | 'box'
    | 'rect'
    | 'edge'
    | 'face'
    | 'multiline'
    | 'polygon'
    | 'planarset'
    | 'matrix';

/** Members of the union T that a check for a class keeps, see {@link Narrowed} */
type Kept<T, AnyC, C> = T extends AnyC ? T : C extends T ? C : never;

/**
 * Type of a value of type T after a check for a generic class, the same as an <code>if</code> narrows it. A
 * plain <code>s is Multiline</code> is wrong for a <code>Multiline&lt;Segment&gt;</code> in T: the guard would widen it,
 * so <code>filter()</code> and <code>every()</code> would not narrow at all (#338).
 * T = any and T = unknown give C.
 * @typeParam AnyC - the class with any type argument
 * @typeParam C - the class with its default type argument
 */
export type Narrowed<T, AnyC, C extends AnyC> = 0 extends 1 & T
    ? Extract<C, T>
    : [Kept<T, AnyC, C>] extends [never]
      ? T & C
      : Kept<T, AnyC, C>;

/**
 * Brand of a value, for dispatch with switch: one property read instead of one per check,
 * which matters where the argument types are mixed (one megamorphic read instead of several).
 * @param s
 * @returns brand, e.g. "point", or undefined if s is not a flatten-js object
 */
export function kindOf(s: unknown): Kind | undefined {
    return s == null ? undefined : (s as {[KIND]?: Kind})[KIND];
}

/**
 * @param s
 * @returns true if s is a Point (from any copy of the library)
 */
export function isPoint(s: unknown): s is Point {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'point';
}

/**
 * @param s
 * @returns true if s is a Vector (from any copy of the library)
 */
export function isVector(s: unknown): s is Vector {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'vector';
}

/**
 * @param s
 * @returns true if s is a Segment (from any copy of the library)
 */
export function isSegment(s: unknown): s is Segment {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'segment';
}

/**
 * @param s
 * @returns true if s is a Line (from any copy of the library)
 */
export function isLine(s: unknown): s is Line {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'line';
}

/**
 * @param s
 * @returns true if s is a Ray (from any copy of the library)
 */
export function isRay(s: unknown): s is Ray {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'ray';
}

/**
 * @param s
 * @returns true if s is a Circle (from any copy of the library)
 */
export function isCircle(s: unknown): s is Circle {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'circle';
}

/**
 * @param s
 * @returns true if s is an Arc (from any copy of the library)
 */
export function isArc(s: unknown): s is Arc {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'arc';
}

/**
 * @param s
 * @returns true if s is a Box (from any copy of the library)
 */
export function isBox(s: unknown): s is Box {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'box';
}

/**
 * @param s
 * @returns true if s is a Rect (from any copy of the library)
 */
export function isRect(s: unknown): s is Rect {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'rect';
}

/**
 * @param s
 * @returns true if s is an Edge (from any copy of the library)
 */
export function isEdge<T>(s: T): s is Narrowed<T, Edge<MultilineEdgeShape>, Edge> {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'edge';
}

/**
 * @param s
 * @returns true if s is a Face (from any copy of the library)
 */
export function isFace(s: unknown): s is Face {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'face';
}

/**
 * @param s
 * @returns true if s is a Multiline (from any copy of the library)
 */
export function isMultiline<T>(s: T): s is Narrowed<T, Multiline, Multiline> {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'multiline';
}

/**
 * @param s
 * @returns true if s is a Polygon (from any copy of the library)
 */
export function isPolygon(s: unknown): s is Polygon {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'polygon';
}

/**
 * @param s
 * @returns true if s is a PlanarSet (from any copy of the library)
 */
export function isPlanarSet<T>(s: T): s is Narrowed<T, PlanarSet<PlanarSetShape>, PlanarSet> {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'planarset';
}

/**
 * @param s
 * @returns true if s is a Matrix (from any copy of the library)
 */
export function isMatrix(s: unknown): s is Matrix {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'matrix';
}
