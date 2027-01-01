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
 * Checks that a value is a Point. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Point
 */
export function isPoint(s: unknown): s is Point {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'point';
}

/**
 * Checks that a value is a Vector. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Vector
 */
export function isVector(s: unknown): s is Vector {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'vector';
}

/**
 * Checks that a value is a Segment. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Segment
 */
export function isSegment(s: unknown): s is Segment {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'segment';
}

/**
 * Checks that a value is a Line. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Line
 */
export function isLine(s: unknown): s is Line {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'line';
}

/**
 * Checks that a value is a Ray. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Ray
 */
export function isRay(s: unknown): s is Ray {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'ray';
}

/**
 * Checks that a value is a Circle. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Circle
 */
export function isCircle(s: unknown): s is Circle {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'circle';
}

/**
 * Checks that a value is an Arc. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is an Arc
 */
export function isArc(s: unknown): s is Arc {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'arc';
}

/**
 * Checks that a value is a Box. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Box
 */
export function isBox(s: unknown): s is Box {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'box';
}

/**
 * Checks that a value is a Rect. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Rect
 */
export function isRect(s: unknown): s is Rect {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'rect';
}

/**
 * Checks that a value is an Edge. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is an Edge
 */
export function isEdge<T>(s: T): s is Narrowed<T, Edge<MultilineEdgeShape>, Edge> {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'edge';
}

/**
 * Checks that a value is a Face. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Face
 */
export function isFace(s: unknown): s is Face {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'face';
}

/**
 * Checks that a value is a Multiline. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Multiline
 */
export function isMultiline<T>(s: T): s is Narrowed<T, Multiline, Multiline> {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'multiline';
}

/**
 * Checks that a value is a Polygon. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Polygon
 */
export function isPolygon(s: unknown): s is Polygon {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'polygon';
}

/**
 * Checks that a value is a PlanarSet. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a PlanarSet
 */
export function isPlanarSet<T>(s: T): s is Narrowed<T, PlanarSet<PlanarSetShape>, PlanarSet> {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'planarset';
}

/**
 * Checks that a value is a Matrix. Unlike <code>instanceof</code> it works for any loaded copy of the library
 * @param s - value to check
 * @returns true if s is a Matrix
 */
export function isMatrix(s: unknown): s is Matrix {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'matrix';
}
